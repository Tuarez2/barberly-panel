// /gestion/horarios (ADM-05, D-31, D-44, nodos 18:1365 y 18:1424): horario general de la barberia
// activa por dia con GET /barberias/:id/horarios, y los barberos con horario propio (solo lectura; su
// edicion es de T2.11). Al volver de Editar dia muestra las citas que ya no caben (RN-24): el PUT las
// devuelve y no cancela ninguna.
import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import type { CitaAfectada, HorarioAtencion } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { useHorarios, useNombresBarberos } from '@/api/horarios';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { Button } from '@/componentes/ui/button';
import { DIAS } from '@/pantallas/gestion-horario-esquema';
import { EncabezadoServicios } from '@/pantallas/gestion-servicios';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.horarios;

export function CargaHorarios() {
  return (
    <p className={cn(tipografia.cuerpo, 'text-texto-secundario')} role="status">
      {t.cargando}
    </p>
  );
}

export function ErrorHorarios({
  error,
  alReintentar,
}: {
  error: unknown;
  alReintentar: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-4">
      <AvisoError mensaje={`${t.errorCarga} ${mensajeDeError(error)}`} />
      <Button type="button" variant="outline" onClick={alReintentar}>
        {t.reintentar}
      </Button>
    </div>
  );
}

// "09:00 – 18:00 · Pausa 13:00 – 14:00" o "Cerrado".
function resumenDia(fila: HorarioAtencion | undefined): string {
  if (!fila) return t.cerrado;
  const rango = t.rango(fila.horaApertura, fila.horaCierre);
  if (fila.inicioPausa === null || fila.finPausa === null) return rango;
  return `${rango} · ${t.pausa(fila.inicioPausa, fila.finPausa)}`;
}

function HorarioGeneral({ filas }: { filas: HorarioAtencion[] }) {
  return (
    <section aria-label={t.general} className="grid gap-2">
      <h2 className={cn(tipografia.etiqueta, 'text-texto-secundario')}>{t.general}</h2>
      {filas.length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinHorario}</p>
      ) : null}
      <ul className="divide-y divide-borde border-y border-borde">
        {DIAS.map((dia) => {
          const fila = filas.find((otra) => otra.diaSemana === dia.numero);
          return (
            <li key={dia.slug}>
              <Link
                to={`/gestion/horarios/${dia.slug}`}
                aria-label={t.editarDia(dia.nombre)}
                className="flex items-center justify-between gap-4 px-1 py-4 transition-colors hover:bg-superficie"
              >
                <span className="grid gap-1 sm:flex sm:items-baseline sm:gap-6">
                  <span className={cn(tipografia.cuerpoFuerte, 'text-tinta sm:w-28')}>
                    {dia.nombre}
                  </span>
                  <span
                    className={cn(
                      tipografia.textoChico,
                      fila ? 'cifra text-tinta' : 'text-texto-secundario',
                    )}
                  >
                    {resumenDia(fila)}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="size-5 shrink-0 text-texto-secundario"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HorariosBarberos({ filas }: { filas: HorarioAtencion[] }) {
  const porBarbero = new Map<string, HorarioAtencion[]>();
  for (const fila of filas) {
    if (fila.barberoId === null) continue;
    porBarbero.set(fila.barberoId, [...(porBarbero.get(fila.barberoId) ?? []), fila]);
  }
  const nombres = useNombresBarberos(porBarbero.size > 0);
  if (porBarbero.size === 0) return null;

  return (
    <section aria-label={t.barberos} className="grid gap-2">
      <h2 className={cn(tipografia.etiqueta, 'text-texto-secundario')}>{t.barberos}</h2>
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.barberosAyuda}</p>
      <ul className="divide-y divide-borde border-y border-borde">
        {[...porBarbero].map(([barberoId, propias]) => (
          <li key={barberoId} className="grid gap-1 px-1 py-4">
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {nombres.data?.get(barberoId) ?? t.barberoSinNombre}
            </span>
            <ul className="grid gap-0.5">
              {DIAS.filter((dia) => propias.some((fila) => fila.diaSemana === dia.numero)).map(
                (dia) => (
                  <li key={dia.slug} className={cn(tipografia.textoChico, 'text-tinta')}>
                    {dia.nombre}:{' '}
                    <span className="cifra">
                      {resumenDia(propias.find((fila) => fila.diaSemana === dia.numero))}
                    </span>
                  </li>
                ),
              )}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Fecha y hora en la zona de la barberia (las citas llegan en UTC).
function formatear(
  iso: string,
  zonaHoraria: string | undefined,
  opciones: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat('es-EC', { ...opciones, timeZone: zonaHoraria }).format(
    new Date(iso),
  );
}

function CitasAfectadas({ citas }: { citas: CitaAfectada[] }) {
  const zonaHoraria = useBarberiaGestion().data?.zonaHoraria;
  const hora: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  return (
    <section
      aria-label={t.afectadas}
      className="grid gap-3 rounded-tarjeta border border-aviso bg-superficie px-5 py-4"
    >
      <h2 className={cn(tipografia.cuerpoFuerte, 'text-aviso')}>{t.afectadas}</h2>
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.afectadasMensaje}</p>
      <ul className="divide-y divide-borde border-t border-borde">
        {citas.map((cita) => {
          const fecha = formatear(cita.iniciaEn, zonaHoraria, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          });
          const rango = t.rango(
            formatear(cita.iniciaEn, zonaHoraria, hora),
            formatear(cita.terminaEn, zonaHoraria, hora),
          );
          return (
            <li key={cita.id} className="grid gap-0.5 pt-3">
              <span className={cn(tipografia.cuerpo, 'text-tinta first-letter:uppercase')}>
                {fecha} · <span className="cifra">{rango}</span>
              </span>
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.citaAfectada(cita.servicio.nombre, cita.barbero.nombreVisible)}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// Editar dia vuelve aqui con el dia guardado y las citas afectadas en el estado de la navegacion.
interface EstadoGuardado {
  guardado: string;
  citasAfectadas: CitaAfectada[];
}

function estadoGuardado(estado: unknown): EstadoGuardado | null {
  const posible = estado as Partial<EstadoGuardado> | null;
  if (typeof posible?.guardado !== 'string' || !Array.isArray(posible.citasAfectadas)) return null;
  return { guardado: posible.guardado, citasAfectadas: posible.citasAfectadas };
}

export function GestionHorarios() {
  const consulta = useHorarios();
  const guardado = estadoGuardado(useLocation().state);

  return (
    <div className="grid gap-6">
      <EncabezadoServicios
        volverA="/gestion"
        textoVolver={textos.gestion.volver}
        titulo={t.titulo}
        subtitulo={t.subtitulo}
      />
      {guardado && guardado.citasAfectadas.length === 0 ? (
        <AvisoExito mensaje={t.guardado(guardado.guardado)} />
      ) : null}
      {guardado && guardado.citasAfectadas.length > 0 ? (
        <CitasAfectadas citas={guardado.citasAfectadas} />
      ) : null}
      {consulta.isPending ? <CargaHorarios /> : null}
      {consulta.isError ? (
        <ErrorHorarios error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {consulta.data ? (
        <>
          <HorarioGeneral filas={consulta.data.filter((fila) => fila.barberoId === null)} />
          <HorariosBarberos filas={consulta.data} />
        </>
      ) : null}
    </div>
  );
}
