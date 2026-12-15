import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleDollarSign } from 'lucide-react';
import { DateTime } from 'luxon';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';

import { ErrorApi, pedir } from '@/api/cliente';
import { esquemaListaDevoluciones, esquemaMarcarDevolucion, type Devolucion } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Input } from '@/componentes/ui/input';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.devoluciones;
const LIMITE = 20;

function rutaDevoluciones(barberiaId: string) {
  return `/barberias/${encodeURIComponent(barberiaId)}/devoluciones`;
}

function useDevoluciones(barberiaId: string, pagina: number, abiertas: boolean, limite: number) {
  const parametros = new URLSearchParams({
    pagina: String(pagina),
    limite: String(limite),
    abiertas: String(abiertas),
  });
  return useQuery({
    queryKey: ['devoluciones', barberiaId, pagina, abiertas, limite],
    queryFn: async ({ signal }) =>
      esquemaListaDevoluciones.parse(
        await pedir(`${rutaDevoluciones(barberiaId)}?${parametros}`, {
          autenticado: true,
          senal: signal,
        }),
      ),
    refetchInterval: 60_000,
  });
}

function fecha(iso: string) {
  return DateTime.fromISO(iso, { zone: 'America/Guayaquil' })
    .setLocale('es-EC')
    .toLocaleString(DateTime.DATETIME_MED);
}

export function AvisoPausaDevoluciones({ barberiaId }: { barberiaId: string }) {
  const consulta = useDevoluciones(barberiaId, 1, true, 1);
  if (!consulta.data?.datos.anticipoPausado) return null;
  return (
    <div role="status" className="grid gap-2 rounded-lg border border-acento p-4">
      <p className="font-semibold">{t.pausa}</p>
      <Link to="/devoluciones" className="w-fit underline">
        {t.verAbiertas}
      </Link>
    </div>
  );
}

function CasoDevolucion({ barberiaId, caso }: { barberiaId: string; caso: Devolucion }) {
  const cliente = useQueryClient();
  const [comprobante, cambiarComprobante] = useState('');
  const [entradaInvalida, fijarEntradaInvalida] = useState(false);
  const guardar = useMutation({
    mutationFn: (cuerpo: { comprobante: string; version: number }) =>
      pedir<Devolucion>(`${rutaDevoluciones(barberiaId)}/${encodeURIComponent(caso.id)}`, {
        metodo: 'PATCH',
        autenticado: true,
        cuerpo,
      }),
    onSuccess: () => cambiarComprobante(''),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['devoluciones', barberiaId] }),
  });
  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const entrada = esquemaMarcarDevolucion.safeParse({ comprobante, version: caso.version });
    fijarEntradaInvalida(!entrada.success);
    if (entrada.success) guardar.mutate(entrada.data);
  }
  const puedeMarcar = ['PENDIENTE', 'VENCIDA', 'RECLAMADA'].includes(caso.estado);
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {t.estados[caso.estado]} <span className="tabular-nums">{t.monto(caso.monto)}</span>
        </CardTitle>
        <Link to={`/agenda/citas/${encodeURIComponent(caso.citaId)}`} className="w-fit underline">
          {t.cita(fecha(caso.iniciaEn))}
        </Link>
        {caso.venceEn && ['PENDIENTE', 'VENCIDA'].includes(caso.estado) ? (
          <p className="text-texto-secundario">{t.plazo(fecha(caso.venceEn))}</p>
        ) : null}
      </CardHeader>
      <CardContent className="grid gap-4">
        <details>
          <summary className="cursor-pointer">{t.evidencia}</summary>
          <div className="mt-3 grid gap-2 text-sm text-texto-secundario">
            {caso.cobradoEn ? <p>{t.cobrado(fecha(caso.cobradoEn))}</p> : null}
            {caso.canceladaEn ? <p>{t.cancelada(fecha(caso.canceladaEn))}</p> : null}
            {caso.politica && caso.aceptadaEn ? (
              <p>{t.politica(fecha(caso.aceptadaEn), caso.politica.condiciones)}</p>
            ) : null}
            <ol className="grid gap-1">
              {caso.historial.map((evento) => (
                <li key={evento.version}>
                  {t.evento(t.estados[evento.estado], fecha(evento.fecha))}
                  {evento.comprobante ? t.numero(evento.comprobante) : ''}
                  {evento.cierreAutomatico ? t.automatico : ''}
                </li>
              ))}
            </ol>
          </div>
        </details>
        {puedeMarcar ? (
          <form onSubmit={enviar} className="grid gap-2 sm:max-w-md">
            <p className="text-sm text-texto-secundario">{t.verificarPasarela}</p>
            <label className="grid gap-1">
              {t.comprobante}
              <Input
                value={comprobante}
                onChange={(e) => cambiarComprobante(e.target.value)}
                required
                maxLength={120}
                autoComplete="off"
                aria-invalid={entradaInvalida}
              />
            </label>
            {entradaInvalida ? <AvisoError mensaje={t.comprobanteInvalido} /> : null}
            <Button
              type="submit"
              disabled={guardar.isPending || !comprobante.trim()}
              className="w-fit"
            >
              {t.marcar}
            </Button>
          </form>
        ) : null}
        {guardar.isError ? (
          <AvisoError
            mensaje={
              guardar.error instanceof ErrorApi && guardar.error.codigo === 'TRANSICION_INVALIDA'
                ? t.transicionInvalida
                : mensajeDeError(guardar.error)
            }
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function ListaDevoluciones({ barberiaId }: { barberiaId: string }) {
  const [pagina, cambiarPagina] = useState(1);
  const [abiertas, cambiarAbiertas] = useState(true);
  const consulta = useDevoluciones(barberiaId, pagina, abiertas, LIMITE);
  const respuesta = consulta.data;
  function filtrar(valor: boolean) {
    cambiarAbiertas(valor);
    cambiarPagina(1);
  }
  return (
    <Pagina titulo={t.titulo}>
      {respuesta?.datos.anticipoPausado ? (
        <p role="status" className="rounded-lg border border-acento p-4">
          {t.pausa}{' '}
          {!abiertas ? (
            <button type="button" className="underline" onClick={() => filtrar(true)}>
              {t.verAbiertas}
            </button>
          ) : null}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t.filtro}>
        <Button
          type="button"
          variant={abiertas ? 'default' : 'outline'}
          aria-pressed={abiertas}
          onClick={() => filtrar(true)}
        >
          {t.abiertas}
        </Button>
        <Button
          type="button"
          variant={!abiertas ? 'default' : 'outline'}
          aria-pressed={!abiertas}
          onClick={() => filtrar(false)}
        >
          {t.cerradas}
        </Button>
      </div>
      {consulta.isPending ? (
        <Skeleton className="h-28 w-full" role="status" aria-label={t.cargando} />
      ) : null}
      {consulta.isError ? (
        <div className="grid gap-2">
          <AvisoError mensaje={mensajeDeError(consulta.error)} />
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => void consulta.refetch()}
          >
            {t.reintentar}
          </Button>
        </div>
      ) : null}
      {respuesta && respuesta.datos.casos.length === 0 ? (
        <EstadoVacio icono={CircleDollarSign} texto={t.vacio} />
      ) : null}
      {respuesta?.datos.casos.map((caso) => (
        <CasoDevolucion key={caso.id} caso={caso} barberiaId={barberiaId} />
      ))}
      {respuesta && (pagina > 1 || pagina * LIMITE < respuesta.meta.total) ? (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pagina <= 1}
            onClick={() => cambiarPagina(pagina - 1)}
          >
            {t.anterior}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pagina * LIMITE >= respuesta.meta.total}
            onClick={() => cambiarPagina(pagina + 1)}
          >
            {t.siguiente}
          </Button>
        </div>
      ) : null}
    </Pagina>
  );
}

export function Devoluciones() {
  const { barberiaId } = useBarberiaActiva();
  return barberiaId ? <ListaDevoluciones key={barberiaId} barberiaId={barberiaId} /> : null;
}
