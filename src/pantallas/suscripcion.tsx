import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { invalidarAgendaYDisponibilidad } from '@/api/citas';
import { prepararPagoSuscripcion, useSuscripcion } from '@/api/suscripcion';
import type { EntradaPagoSuscripcion, Suscripcion as DatosSuscripcion } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { Pagina } from '@/componentes/pagina';
import { Casilla } from '@/componentes/ui/casilla';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.suscripcion;

export function DisponibleEnPro() {
  return (
    <Link to="/suscripcion" className="w-fit font-medium underline underline-offset-4">
      {t.disponiblePro}
    </Link>
  );
}

export function AvisoSuscripcion({ datos }: { datos: DatosSuscripcion | undefined }) {
  if (datos?.estado !== 'GRACIA' && datos?.estado !== 'SUSPENDIDA') return null;
  return (
    <aside
      role="status"
      className="mx-auto mb-5 flex max-w-7xl flex-wrap items-center justify-between gap-2 rounded-lg border border-acento bg-superficie p-4"
    >
      <p>{datos.estado === 'GRACIA' ? t.enGracia(datos.diasRestantes) : t.suspendida}</p>
      <Link to="/suscripcion" className="font-medium underline">
        {t.verSuscripcion}
      </Link>
    </aside>
  );
}

const planes = ['BASICO', 'PRO'] as const;

function Incluida({ incluida }: { incluida: boolean }) {
  const Icono = incluida ? Check : Minus;
  return (
    <span className="inline-flex items-center gap-1">
      <Icono size={16} aria-hidden="true" />
      <span className="sr-only">{incluida ? t.incluye : t.excluye}</span>
    </span>
  );
}

function Comparacion({ datos }: { datos: DatosSuscripcion }) {
  return (
    <section className="grid gap-3" aria-labelledby="comparacion-planes">
      <h2 id="comparacion-planes" className="font-semibold">
        {t.comparar}
      </h2>
      <div className="overflow-x-auto rounded-lg border border-borde bg-superficie">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-borde">
            <tr>
              <th scope="col" className="p-3">
                {t.funcionalidad}
              </th>
              {planes.map((plan) => (
                <th key={plan} scope="col" className="min-w-24 p-3">
                  {t.planes[plan]}
                  <span className="block font-normal text-texto-secundario">
                    {datos.precios[plan] === null
                      ? t.precioPendiente
                      : t.precio(datos.precios[plan])}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-borde">
            <tr>
              <th scope="row" className="p-3 font-medium">
                {t.barberos}
              </th>
              <td className="p-3">3</td>
              <td className="p-3">10</td>
            </tr>
            {t.comparacion.map(({ etiqueta, ambos }) => (
              <tr key={etiqueta}>
                <th scope="row" className="p-3 font-normal">
                  {etiqueta}
                </th>
                <td className="p-3">
                  <Incluida incluida={ambos} />
                </td>
                <td className="p-3">
                  <Incluida incluida />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Activacion({ datos, barberiaId }: { datos: DatosSuscripcion; barberiaId: string }) {
  const clienteConsultas = useQueryClient();
  const [plan, elegirPlan] = useState<EntradaPagoSuscripcion['plan']>(datos.plan);
  const [elegidos, cambiarElegidos] = useState<string[]>([]);
  const necesitaSeleccion = plan === 'BASICO' && datos.barberos.length > 3;
  const pago = useMutation({
    mutationFn: () =>
      prepararPagoSuscripcion(barberiaId, {
        plan,
        ...(necesitaSeleccion ? { perfilesActivos: elegidos } : {}),
      }),
    onSuccess: () => {
      if (necesitaSeleccion) {
        void invalidarAgendaYDisponibilidad(clienteConsultas, barberiaId);
      }
    },
    retry: false,
  });
  function alternar(id: string) {
    cambiarElegidos((actual) =>
      actual.includes(id) ? actual.filter((perfil) => perfil !== id) : [...actual, id],
    );
    pago.reset();
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t.activar}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-texto-secundario">
          {datos.pagoSimulado ? t.modoPrueba : t.activacionManual}
        </p>
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 font-medium">{t.elegirPlan}</legend>
          {planes.map((opcion) => (
            <label key={opcion} className="relative block">
              <input
                type="radio"
                className="peer sr-only"
                name="plan-suscripcion"
                checked={plan === opcion}
                disabled={pago.isPending}
                onChange={() => {
                  elegirPlan(opcion);
                  cambiarElegidos([]);
                  pago.reset();
                }}
              />
              <span className="flex min-h-12 cursor-pointer items-center gap-2 rounded-boton border border-borde px-4 py-2 peer-checked:border-tinta peer-checked:bg-fondo peer-checked:font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-tinta peer-disabled:cursor-not-allowed peer-disabled:opacity-60">
                <span
                  aria-hidden="true"
                  className="grid size-4 shrink-0 place-items-center rounded-total border border-current"
                >
                  {plan === opcion ? <span className="size-2 rounded-total bg-tinta" /> : null}
                </span>
                {t.planes[opcion]}
              </span>
            </label>
          ))}
        </fieldset>
        {necesitaSeleccion ? (
          <fieldset className="grid gap-2 border-t border-borde pt-3">
            <legend className="font-medium">{t.elegirBarberos}</legend>
            <p className="text-sm text-texto-secundario">{t.conservarCitas}</p>
            {datos.barberos.map(({ id, nombre, propietario, citasFuturas }) => (
              <label key={id} className="flex min-h-10 items-center gap-3 border-b border-borde">
                <Casilla
                  checked={elegidos.includes(id)}
                  disabled={pago.isPending || (!elegidos.includes(id) && elegidos.length === 3)}
                  onChange={() => alternar(id)}
                />
                <span>
                  {nombre}
                  {propietario ? ` · ${t.propietario}` : ''}
                </span>
                <span className="ml-auto text-sm text-texto-secundario">
                  {t.citasFuturas(citasFuturas)}
                </span>
              </label>
            ))}
          </fieldset>
        ) : null}
        {pago.isError ? <AvisoError mensaje={mensajeDeError(pago.error)} /> : null}
        {!datos.pagoSimulado ? (
          !necesitaSeleccion || elegidos.length > 0 ? (
            <label className="grid gap-1 text-sm">
              {t.seleccionManual}
              <textarea
                readOnly
                rows={necesitaSeleccion ? 5 : 2}
                className="w-full rounded-boton border border-borde bg-fondo p-2"
                value={[
                  `${t.referenciaBarberia}: ${barberiaId}`,
                  `${t.elegirPlan}: ${t.planes[plan]}`,
                  ...datos.barberos
                    .filter(({ id }) => necesitaSeleccion && elegidos.includes(id))
                    .map(({ id, nombre }) => `${nombre}: ${id}`),
                ].join('\n')}
              />
            </label>
          ) : null
        ) : pago.data ? (
          <Button asChild className="w-fit">
            <a href={pago.data}>{t.abrirPago}</a>
          </Button>
        ) : (
          <Button
            className="w-fit"
            disabled={pago.isPending || (necesitaSeleccion && elegidos.length === 0)}
            onClick={() => pago.mutate()}
          >
            {pago.isPending ? t.preparando : t.pagar}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function Suscripcion() {
  const { barberiaId } = useBarberiaActiva();
  const consulta = useSuscripcion(barberiaId);
  const datos = consulta.data;
  return (
    <Pagina titulo={t.titulo}>
      {consulta.isPending ? (
        <Skeleton className="h-32 w-full" role="status" aria-label={t.cargando} />
      ) : null}
      {consulta.isError ? (
        <div className="grid gap-2">
          <AvisoError mensaje={mensajeDeError(consulta.error)} />
          <Button variant="outline" className="w-fit" onClick={() => void consulta.refetch()}>
            {t.reintentar}
          </Button>
        </div>
      ) : null}
      {datos && barberiaId ? (
        <>
          <Card className="border-l-4 border-l-acento">
            <CardHeader>
              <CardTitle>
                {t.planes[datos.plan]} · {t.estados[datos.estado]}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {datos.venceEn ? (
                <p>
                  {t.vencimiento(
                    DateTime.fromISO(datos.venceEn)
                      .setZone('America/Guayaquil')
                      .setLocale('es-EC')
                      .toLocaleString(DateTime.DATE_FULL),
                    datos.diasRestantes,
                  )}
                </p>
              ) : (
                <p>{t.suspendida}</p>
              )}
            </CardContent>
          </Card>
          <Activacion key={barberiaId} datos={datos} barberiaId={barberiaId} />
          <Comparacion datos={datos} />
        </>
      ) : null}
    </Pagina>
  );
}
