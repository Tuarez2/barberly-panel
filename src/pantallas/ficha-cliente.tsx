// /clientes/:clave (E4D.G, T10.31, D-82): ficha del cliente en la barbería activa.
// Muestra historial, conteos, gasto total/promedio (solo pagos APROBADO), última visita,
// intervalo habitual (D-69), próxima cita y último servicio. Nunca muestra correo ni exporta CSV.
import { CalendarClock, Phone, UserX } from 'lucide-react';
import { DateTime } from 'luxon';
import { Link, useNavigate, useParams } from 'react-router';

import { ErrorApi } from '@/api/cliente';
import { useFichaCliente } from '@/api/clientes-inactivos';
import { useBarberiaGestion } from '@/api/gestion';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { MarcaClienteInsignia } from '@/componentes/marca-cliente';
import { Pagina } from '@/componentes/pagina';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { InsigniaEstado } from './agenda-estado';
import { horaLocal } from './agenda-utilidades';
import { hrefTelefono } from './cita-utilidades';
import { mostrarCelular } from '@/api/contrato';

const t = textos.fichaCliente;
const MESES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

function formatearFechaLocal(iso: string, zonaHoraria: string): string {
  const local = DateTime.fromISO(iso, { zone: zonaHoraria });
  if (!local.isValid) return iso;
  return `${local.day} ${MESES[local.month - 1] ?? ''} ${local.year}`;
}

function TarjetaMetrica({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <Card className="py-4">
      <CardContent className="grid gap-1">
        <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{etiqueta}</span>
        <span className={cn(tipografia.cifra, 'text-tinta tabular-nums')}>{valor}</span>
      </CardContent>
    </Card>
  );
}

export function FichaCliente() {
  const { clave } = useParams<{ clave: string }>();
  const navegar = useNavigate();
  const barberia = useBarberiaGestion().data;
  const zonaHoraria = barberia?.zonaHoraria ?? 'America/Guayaquil';
  const consulta = useFichaCliente(clave);

  if (consulta.isPending) {
    return (
      <Pagina titulo={t.titulo}>
        <div className="grid gap-4" role="status" aria-label={t.cargando}>
          <Skeleton className="h-24 w-full" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-44 w-full" />
        </div>
      </Pagina>
    );
  }

  if (consulta.isError) {
    const noEncontrado =
      consulta.error instanceof ErrorApi &&
      (consulta.error.http === 404 || consulta.error.codigo === 'NO_ENCONTRADO');
    return (
      <Pagina titulo={t.titulo}>
        {noEncontrado ? (
          <EstadoVacio
            icono={UserX}
            texto={t.noEncontrado}
            textoAccion={t.volverClientes}
            varianteAccion="outline"
            alAccion={() => void navegar('/clientes-inactivos')}
          />
        ) : (
          <EstadoError
            mensaje={t.error}
            textoReintentar={t.reintentar}
            alReintentar={() => void consulta.refetch()}
          />
        )}
      </Pagina>
    );
  }

  const ficha = consulta.data;

  return (
    <Pagina titulo={ficha.nombre}>
      <Card className="py-5">
        <CardContent className="flex flex-wrap items-center justify-between gap-4">
          <div className="grid gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <MarcaClienteInsignia marca={ficha.marcaCliente} />
            </div>
            <span className="flex items-center gap-2 cuerpo text-tinta">
              <Phone
                aria-hidden="true"
                strokeWidth={1.75}
                className="size-4 text-texto-secundario"
              />
              {ficha.telefono ? mostrarCelular(ficha.telefono) : t.sinTelefono}
            </span>
          </div>
          {ficha.telefono ? (
            <a
              href={hrefTelefono(ficha.telefono)}
              aria-label={t.llamarA(mostrarCelular(ficha.telefono))}
              className="cuerpo-fuerte inline-flex min-h-11 items-center text-tinta underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {t.llamar}
            </a>
          ) : null}
        </CardContent>
      </Card>

      <section aria-labelledby="ficha-resumen" className="grid gap-3">
        <h2 id="ficha-resumen" className={cn(tipografia.subtitulo, 'text-tinta')}>
          {t.resumenTitulo}
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <TarjetaMetrica
            etiqueta={t.visitasCompletadas}
            valor={String(ficha.visitasCompletadas)}
          />
          <TarjetaMetrica etiqueta={t.cancelaciones} valor={String(ficha.cancelaciones)} />
          <TarjetaMetrica etiqueta={t.ausencias} valor={String(ficha.ausencias)} />
          <TarjetaMetrica etiqueta={t.gastoTotal} valor={`$${ficha.gastoTotal}`} />
          <TarjetaMetrica etiqueta={t.gastoPromedio} valor={`$${ficha.gastoPromedio}`} />
        </div>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.notaPagos}</p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className={cn(tipografia.subtitulo, 'text-tinta')}>
            {t.detalleTitulo}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1">
              <dt className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.ultimaVisita}
              </dt>
              <dd className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                {ficha.ultimaVisita
                  ? `${formatearFechaLocal(ficha.ultimaVisita.fecha, zonaHoraria)} · ${t.conBarbero(ficha.ultimaVisita.servicio.nombre, ficha.ultimaVisita.barbero.nombreVisible)}`
                  : t.sinVisitas}
              </dd>
            </div>
            <div className="grid gap-1">
              <dt className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.ultimoServicio}
              </dt>
              <dd className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                {ficha.ultimoServicio ? ficha.ultimoServicio.nombre : t.sinServicio}
              </dd>
            </div>
            <div className="grid gap-1">
              <dt className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.intervaloHabitual}
              </dt>
              <dd className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                {ficha.intervaloDias !== null ? t.cadaDias(ficha.intervaloDias) : t.sinIntervalo}
              </dd>
            </div>
            <div className="grid gap-1">
              <dt className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.proximaCita}
              </dt>
              <dd className="grid gap-1.5">
                {ficha.proximaCita ? (
                  <>
                    <span
                      className={cn(
                        tipografia.cuerpoFuerte,
                        'flex items-center gap-1.5 text-tinta',
                      )}
                    >
                      <CalendarClock
                        aria-hidden="true"
                        strokeWidth={1.75}
                        className="size-4 shrink-0 text-texto-secundario"
                      />
                      {formatearFechaLocal(ficha.proximaCita.iniciaEn, zonaHoraria)}{' '}
                      {horaLocal(ficha.proximaCita.iniciaEn, zonaHoraria)} ·{' '}
                      {t.conBarbero(
                        ficha.proximaCita.servicio.nombre,
                        ficha.proximaCita.barbero.nombreVisible,
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <InsigniaEstado estado={ficha.proximaCita.estado} />
                      <Link
                        to={`/agenda/citas/${ficha.proximaCita.id}`}
                        className="texto-chico inline-flex min-h-11 items-center font-semibold text-tinta underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        {t.verCita}
                      </Link>
                    </div>
                  </>
                ) : (
                  <span className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
                    {t.sinProximaCita}
                  </span>
                )}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </Pagina>
  );
}
