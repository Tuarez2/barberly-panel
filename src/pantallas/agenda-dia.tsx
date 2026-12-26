// Vista Día de la Agenda (AGE-01, AGE-02, AGE-11, D-120, D-157, T10.365, T10.366):
// - Columnas desde `dia.barberos` en su orden estable, cabecera con foto/inicial, nombre y conteo
//   o motivo del día.
// - Ancho mínimo de 136 px por columna (6 barberos caben en 1060 px con menú abierto); si no caben,
//   columna de horas fija a la izquierda y aviso visible con botones para desplazarse.
// - Jornada clara, fuera de jornada atenuado, pausas marcadas «Pausa», bloqueos recortados al
//   rango visible (nunca lo estiran) y con «Por aprobar» si están PENDIENTE.
// - Botón «+» solo si el bloque completo de 15 min cabe en un hueco de la API, es ≥ ahora y no
//   tiene tarjeta encima (nunca en fechas pasadas).
// - Línea de «ahora» detrás de las tarjetas con píldora de hora sobre la columna de horas.
// - Resalte breve de citas recién llegadas comparando TODAS las citas del día (ajuste 8).
import { CalendarX, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { urlArchivo } from '@/api/cliente';
import type {
  BarberoDiaAgenda,
  Bloqueo,
  CitaAgenda,
  DiaAgenda,
  EstadoCita,
  JornadaAgenda,
} from '@/api/contrato';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { useRelojAnticipos } from '@/utilidades/reloj-anticipo';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { ALTURA_ESPACIO, BloqueCitaDia, pxEnDia } from './agenda-dia-tarjeta';
import {
  MINUTOS_DEL_DIA,
  MINUTOS_POR_ESPACIO,
  minutosAhora,
  minutosEnDia,
  textoMinutos,
} from './agenda-utilidades';

const t = textos.agenda;
const ALTURA_ENCABEZADO = 56; // px (h-14)
const MARGEN_SCROLL_AHORA = 96;
const ANCHO_HORAS_PX = 60; // 3.75rem
const ANCHO_COLUMNA_MIN_PX = 136;
const INICIO_RESPALDO = 8 * 60;
const FIN_RESPALDO = 20 * 60;
const DURACION_RESALTE_MS = 1200;

function minutosDeHora(hora: string): number {
  const [h, m] = hora.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

function prefiereReducirMovimiento(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface HorarioDiaGeneral {
  horaApertura: string;
  horaCierre: string;
}

interface Props {
  barberiaId: string;
  fecha: string;
  hoy: string;
  zona: string;
  barberos: BarberoDiaAgenda[];
  dia: DiaAgenda | undefined;
  horarioDia?: HorarioDiaGeneral | null;
  estado: EstadoCita | null;
  esHoy: boolean;
  alRegistrar: (barberoId: string, hora: string) => void;
  alAbrirCita: (citaId: string) => void;
  alVencerAnticipo: () => void;
}

// La hora actual se calcula en cada render; el intervalo solo fuerza el redibujado cada minuto.
function useMinutosAhora(zona: string, activo: boolean): number | null {
  const [, setLatido] = useState(0);
  useEffect(() => {
    if (!activo) return undefined;
    const intervalo = setInterval(() => setLatido((n) => n + 1), 60_000);
    return () => clearInterval(intervalo);
  }, [activo]);
  return activo ? minutosAhora(zona) : null;
}

function AvatarColumna({ nombre, urlFoto }: { nombre: string; urlFoto: string | null }) {
  if (urlFoto) {
    return (
      <img
        src={urlArchivo(urlFoto)}
        alt=""
        aria-hidden="true"
        className="size-7 shrink-0 rounded-total border border-borde object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        tipografia.textoChico,
        'flex size-7 shrink-0 items-center justify-center rounded-total border border-borde bg-fondo font-semibold text-texto-secundario',
      )}
    >
      {nombre.charAt(0).toUpperCase()}
    </span>
  );
}

function subtituloColumna(
  barbero: BarberoDiaAgenda,
  cantidadCitas: number,
  esHoy: boolean,
): string {
  switch (barbero.motivo) {
    case 'NO_TRABAJA':
      return esHoy ? t.cabeceraColumna.hoyNoTrabaja : t.cabeceraColumna.noTrabajaDia;
    case 'DIA_LIBRE':
      return t.cabeceraColumna.diaLibre;
    case 'SIN_HORARIO':
      return t.cabeceraColumna.sinHorario;
    case 'LOCAL_CERRADO':
      return t.cabeceraColumna.localCerrado;
    case 'INACTIVO':
      return t.cabeceraColumna.inactivo;
    case null:
      return cantidadCitas > 0
        ? t.cabeceraColumna.citas(cantidadCitas)
        : t.cabeceraColumna.sinCitas;
  }
}

function horaFinBloqueo(terminaEn: string, fecha: string, zona: string): string {
  const local = aFechaHoraLocal(terminaEn, zona);
  if (local.fecha > fecha && local.hora === '00:00') return '24:00';
  return local.hora;
}

function BloqueBloqueo({
  bloqueo,
  fecha,
  zona,
  inicioDia,
  finDia,
}: {
  bloqueo: Bloqueo;
  fecha: string;
  zona: string;
  inicioDia: number;
  finDia: number;
}) {
  const inicioReal = minutosEnDia(bloqueo.iniciaEn, fecha, zona);
  const finReal = minutosEnDia(bloqueo.terminaEn, fecha, zona);
  const inicio = Math.max(inicioDia, inicioReal);
  const fin = Math.min(finDia, finReal);
  if (fin <= inicio) return null;

  const horaFin = horaFinBloqueo(bloqueo.terminaEn, fecha, zona);
  const alto = Math.max(pxEnDia(fin, inicioDia) - pxEnDia(inicio, inicioDia), ALTURA_ESPACIO);

  return (
    <div
      data-testid="bloqueo"
      data-estado-bloqueo={bloqueo.estado}
      style={{ top: pxEnDia(inicio, inicioDia), height: alto }}
      className={cn(
        'absolute inset-x-1 z-[4] overflow-hidden rounded-chico border bg-superficie px-2 py-0.5 text-texto-secundario',
        bloqueo.estado === 'PENDIENTE' ? 'border-dashed border-aviso/70' : 'border-borde',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0',
          bloqueo.estado === 'PENDIENTE' ? 'bg-aviso/10' : 'bg-borde/70',
        )}
      />
      <p className={cn(tipografia.textoChico, 'relative z-10 truncate font-semibold text-tinta')}>
        {t.bloqueadoHasta(horaFin)}
      </p>
      {bloqueo.estado === 'PENDIENTE' ? (
        <p
          data-testid="bloqueo-por-aprobar"
          className="relative z-10 truncate text-xs font-semibold text-aviso"
        >
          {t.porAprobar}
        </p>
      ) : null}
      {bloqueo.motivo ? <p className="relative z-10 truncate text-xs">{bloqueo.motivo}</p> : null}
    </div>
  );
}

function rangoHorarioVisible(
  barberos: BarberoDiaAgenda[],
  citas: CitaAgenda[],
  fecha: string,
  zona: string,
  horarioDia: HorarioDiaGeneral | null,
): { inicioDia: number; finDia: number } {
  const puntosInicio: number[] = [];
  const puntosFin: number[] = [];

  for (const barbero of barberos) {
    if (barbero.jornada) {
      puntosInicio.push(minutosDeHora(barbero.jornada.inicio));
      puntosFin.push(minutosDeHora(barbero.jornada.fin));
    }
  }
  for (const cita of citas) {
    puntosInicio.push(minutosEnDia(cita.iniciaEn, fecha, zona));
    puntosFin.push(minutosEnDia(cita.terminaEn, fecha, zona));
  }

  if (puntosInicio.length > 0 && puntosFin.length > 0) {
    const inicioDia = Math.max(0, Math.floor(Math.min(...puntosInicio) / 60) * 60);
    const finDia = Math.min(
      MINUTOS_DEL_DIA,
      Math.max(Math.ceil(Math.max(...puntosFin) / 60) * 60, inicioDia + 60),
    );
    return { inicioDia, finDia };
  }

  const inicioBase = horarioDia
    ? Math.floor(minutosDeHora(horarioDia.horaApertura) / 60) * 60
    : INICIO_RESPALDO;
  const finBase = horarioDia
    ? Math.max(Math.ceil(minutosDeHora(horarioDia.horaCierre) / 60) * 60, inicioBase + 60)
    : FIN_RESPALDO;
  return { inicioDia: inicioBase, finDia: Math.min(MINUTOS_DEL_DIA, finBase) };
}

export function AgendaDia({
  barberiaId,
  fecha,
  hoy,
  zona,
  barberos,
  dia,
  horarioDia = null,
  estado,
  esHoy,
  alRegistrar,
  alAbrirCita,
  alVencerAnticipo,
}: Props) {
  const ahora = useMinutosAhora(zona, esHoy);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const desplazadaFecha = useRef<string | null>(null);
  const citas = useMemo(() => dia?.citas ?? [], [dia?.citas]);
  const bloqueos = dia?.bloqueos ?? [];

  // Reloj local compartido para citas PENDIENTE con plazo de anticipo (una sola recarga por cita).
  const ahoraMs = useRelojAnticipos(citas, alVencerAnticipo);

  // Ajuste 8: compara TODAS las citas del día (no las filtradas) para que quitar un filtro
  // nunca resalte citas que ya estaban ahí.
  const estadoVistos = useRef<{ clave: string; ids: Set<string> } | null>(null);
  const [resaltadas, setResaltadas] = useState<Set<string>>(() => new Set());
  const claveDia = `${barberiaId}|${fecha}`;
  const firmaCitasDia = citas.map((c) => c.id).join(',');

  useEffect(() => {
    const idsActuales = firmaCitasDia ? firmaCitasDia.split(',') : [];
    if (!estadoVistos.current || estadoVistos.current.clave !== claveDia) {
      estadoVistos.current = { clave: claveDia, ids: new Set(idsActuales) };
      return;
    }
    const nuevas = idsActuales.filter((id) => !estadoVistos.current!.ids.has(id));
    for (const id of idsActuales) estadoVistos.current.ids.add(id);
    if (nuevas.length === 0) return;

    const idInicio = setTimeout(() => {
      setResaltadas((prev) => {
        const next = new Set(prev);
        for (const id of nuevas) next.add(id);
        return next;
      });
    }, 0);
    const idFin = setTimeout(() => {
      setResaltadas((prev) => {
        const next = new Set(prev);
        for (const id of nuevas) next.delete(id);
        return next;
      });
    }, DURACION_RESALTE_MS);
    return () => {
      clearTimeout(idInicio);
      clearTimeout(idFin);
    };
  }, [claveDia, firmaCitasDia]);

  const localCerradoSinCitas =
    barberos.length > 0 &&
    barberos.every((b) => b.motivo === 'LOCAL_CERRADO') &&
    citas.length === 0;

  const { inicioDia, finDia } = rangoHorarioVisible(barberos, citas, fecha, zona, horarioDia);

  // Desplaza una sola vez a la hora actual al entrar en Hoy (el refresco de 30 s no lo mueve).
  useEffect(() => {
    if (localCerradoSinCitas) return;
    if (!esHoy) {
      desplazadaFecha.current = null;
      return;
    }
    if (ahora === null || ahora < inicioDia || ahora > finDia) return;
    if (desplazadaFecha.current === fecha) return;
    const contenedor = contenedorRef.current;
    if (!contenedor) return;
    desplazadaFecha.current = fecha;
    const destino = Math.max(
      0,
      ALTURA_ENCABEZADO + pxEnDia(ahora, inicioDia) - MARGEN_SCROLL_AHORA,
    );
    if (typeof contenedor.scrollTo === 'function') {
      contenedor.scrollTo({
        top: destino,
        behavior: prefiereReducirMovimiento() ? 'auto' : 'smooth',
      });
    } else {
      contenedor.scrollTop = destino;
    }
  }, [localCerradoSinCitas, esHoy, fecha, ahora, inicioDia, finDia]);

  // Medición de columnas ocultas horizontalmente para el aviso con botón.
  const [ocultos, setOcultos] = useState({ izquierda: 0, derecha: 0 });
  useEffect(() => {
    const contenedor = contenedorRef.current;
    if (!contenedor || localCerradoSinCitas) return;

    const medir = () => {
      const { scrollLeft, clientWidth, scrollWidth } = contenedor;
      if (scrollWidth <= clientWidth + 2) {
        setOcultos((prev) =>
          prev.izquierda === 0 && prev.derecha === 0 ? prev : { izquierda: 0, derecha: 0 },
        );
        return;
      }
      const cabeceras = contenedor.querySelectorAll<HTMLElement>('[data-cabecera-barbero]');
      let izquierda = 0;
      let derecha = 0;
      for (const el of cabeceras) {
        const bordeIzq = el.offsetLeft;
        const bordeDer = bordeIzq + el.offsetWidth;
        if (bordeDer > scrollLeft + clientWidth + 4) derecha += 1;
        else if (bordeIzq < scrollLeft + ANCHO_HORAS_PX - 4) izquierda += 1;
      }
      setOcultos((prev) =>
        prev.izquierda === izquierda && prev.derecha === derecha ? prev : { izquierda, derecha },
      );
    };

    medir();
    contenedor.addEventListener('scroll', medir, { passive: true });
    let observador: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observador = new ResizeObserver(medir);
      observador.observe(contenedor);
    }
    return () => {
      contenedor.removeEventListener('scroll', medir);
      observador?.disconnect();
    };
  }, [barberos.length, localCerradoSinCitas]);

  if (localCerradoSinCitas) {
    return (
      <div data-testid="agenda-local-cerrado">
        <EstadoVacio icono={CalendarX} texto={esHoy ? t.localCerradoHoy : t.localCerradoDia} />
      </div>
    );
  }

  const desplazarColumnas = (sentido: 1 | -1) => {
    const contenedor = contenedorRef.current;
    if (!contenedor) return;
    const cabeceras = [...contenedor.querySelectorAll<HTMLElement>('[data-cabecera-barbero]')];
    const maxScrollLeft = Math.max(0, contenedor.scrollWidth - contenedor.clientWidth);
    const anchoVisible = Math.max(0, contenedor.clientWidth - ANCHO_HORAS_PX);

    let destino: number;
    if (cabeceras.length > 0 && cabeceras[0]!.offsetWidth > 0) {
      const anchoCol = cabeceras[0]!.offsetWidth;
      const pasoColumnas = Math.max(1, Math.floor(anchoVisible / anchoCol));
      const actualIzq = contenedor.scrollLeft + ANCHO_HORAS_PX;
      const indicePrimeraVisible = cabeceras.findIndex(
        (el) => el.offsetLeft + el.offsetWidth > actualIzq + 4,
      );
      const base = indicePrimeraVisible === -1 ? 0 : indicePrimeraVisible;
      const indiceObjetivo =
        sentido === 1
          ? Math.min(cabeceras.length - 1, base + pasoColumnas)
          : Math.max(0, base - pasoColumnas);
      destino = Math.min(
        maxScrollLeft,
        Math.max(0, cabeceras[indiceObjetivo]!.offsetLeft - ANCHO_HORAS_PX),
      );
    } else {
      const paso = Math.max(ANCHO_COLUMNA_MIN_PX, anchoVisible);
      destino = Math.min(maxScrollLeft, Math.max(0, contenedor.scrollLeft + sentido * paso));
    }

    if (typeof contenedor.scrollTo === 'function') {
      contenedor.scrollTo({
        left: destino,
        behavior: prefiereReducirMovimiento() ? 'auto' : 'smooth',
      });
    } else {
      contenedor.scrollLeft = destino;
    }
  };

  const espacios = Array.from(
    { length: (finDia - inicioDia) / MINUTOS_POR_ESPACIO },
    (_, i) => inicioDia + i * MINUTOS_POR_ESPACIO,
  );
  const alto = espacios.length * ALTURA_ESPACIO;
  const horas = espacios.filter((m) => m % 60 === 0);

  const visibles = citas.filter((c) =>
    estado === null ? c.estado !== 'CANCELADA' : c.estado === estado,
  );
  const esFechaPasada = Boolean(hoy && fecha < hoy);
  const mostrarAhora = esHoy && ahora !== null && ahora >= inicioDia && ahora <= finDia;
  const mostrarAvisoScroll = ocultos.derecha > 0 || ocultos.izquierda > 0;
  const textoAvisoScroll =
    ocultos.derecha > 0
      ? t.faltanBarberos(ocultos.derecha)
      : ocultos.izquierda > 0
        ? t.barberosAntes(ocultos.izquierda)
        : '';
  const anchoMinimoGrilla = ANCHO_HORAS_PX + barberos.length * ANCHO_COLUMNA_MIN_PX;

  return (
    <div className="grid min-w-0 gap-2">
      {mostrarAvisoScroll ? (
        <div
          data-testid="aviso-scroll-barberos"
          className="flex min-w-0 flex-nowrap items-center justify-between gap-2 rounded-chico border border-borde bg-fondo px-2.5 py-1"
        >
          <span
            data-testid="texto-scroll-barberos"
            className={cn(tipografia.textoChico, 'min-w-0 flex-1 truncate text-texto-secundario')}
          >
            {textoAvisoScroll}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t.verAnterioresBarberosEtiqueta}
              disabled={ocultos.izquierda === 0}
              onClick={() => desplazarColumnas(-1)}
              className="min-h-11 min-w-11 px-2 sm:px-3"
            >
              <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
              <span className="hidden sm:inline">{t.verAnterioresBarberos}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={t.verMasBarberosEtiqueta}
              disabled={ocultos.derecha === 0}
              onClick={() => desplazarColumnas(1)}
              className="min-h-11 min-w-11 px-2 sm:px-3"
            >
              <span className="hidden sm:inline">{t.verMasBarberos}</span>
              <ChevronRight aria-hidden="true" strokeWidth={1.75} />
            </Button>
          </div>
        </div>
      ) : null}

      <div
        ref={contenedorRef}
        data-testid="agenda-dia"
        className={cn(
          'min-h-[22rem] overflow-auto rounded-tarjeta border border-borde bg-superficie',
          mostrarAvisoScroll ? 'max-h-[calc(100dvh-20rem)]' : 'max-h-[calc(100dvh-16rem)]',
        )}
      >
        <div
          data-testid="grilla-agenda-dia"
          className="relative grid w-full"
          style={{
            minWidth: `${anchoMinimoGrilla}px`,
            gridTemplateColumns: `${ANCHO_HORAS_PX}px repeat(${barberos.length}, minmax(${ANCHO_COLUMNA_MIN_PX}px, 1fr))`,
          }}
        >
          {/* Esquina superior izquierda fija */}
          <div className="sticky top-0 left-0 z-30 h-14 border-r border-b border-borde bg-superficie" />

          {/* Cabecera por barbero */}
          {barberos.map((barbero) => {
            const citasNoCanceladas = citas.filter(
              (c) => c.barbero.id === barbero.barberoId && c.estado !== 'CANCELADA',
            ).length;
            const subtitulo = subtituloColumna(barbero, citasNoCanceladas, esHoy);
            return (
              <div
                key={barbero.barberoId}
                data-cabecera-barbero={barbero.barberoId}
                className="sticky top-0 z-20 flex h-14 min-w-0 items-center gap-2 border-b border-l border-borde bg-superficie px-2.5"
              >
                <AvatarColumna nombre={barbero.nombreVisible} urlFoto={barbero.urlFoto} />
                <div className="grid min-w-0 flex-1">
                  <h2 className={cn(tipografia.textoChico, 'truncate font-semibold text-tinta')}>
                    {barbero.nombreVisible}
                  </h2>
                  <p className="truncate text-xs text-texto-secundario">{subtitulo}</p>
                </div>
              </div>
            );
          })}

          {/* Columna de horas fija a la izquierda */}
          <div
            className="sticky left-0 z-20 border-r border-borde bg-superficie"
            style={{ height: alto }}
            aria-hidden="true"
          >
            {horas.map((minutos) => (
              <span
                key={minutos}
                className="absolute right-2 -translate-y-1/2 text-xs text-texto-secundario tabular-nums"
                style={{ top: pxEnDia(minutos, inicioDia) + (minutos === inicioDia ? 8 : 0) }}
              >
                {textoMinutos(minutos)}
              </span>
            ))}
            {mostrarAhora && ahora !== null ? (
              <span
                data-testid="hora-linea-ahora"
                style={{ top: pxEnDia(ahora, inicioDia) }}
                className="absolute right-1 z-25 -translate-y-1/2 rounded-chico bg-primario px-1.5 py-0.5 text-xs leading-none font-semibold text-sobre-primario tabular-nums"
              >
                {textoMinutos(ahora)}
              </span>
            ) : null}
          </div>

          {/* Columnas de barberos */}
          {barberos.map((barbero) => {
            const suyosBloqueos = bloqueos.filter(
              (b) => b.barberoId === null || b.barberoId === barbero.barberoId,
            );
            const citasColumna = visibles.filter((c) => c.barbero.id === barbero.barberoId);
            const rangosTarjetas: [number, number][] = citasColumna.map((c) => {
              const ini = minutosEnDia(c.iniciaEn, fecha, zona);
              const fin = Math.max(
                minutosEnDia(c.terminaEn, fecha, zona),
                ini + MINUTOS_POR_ESPACIO,
              );
              return [ini, fin];
            });
            const huecosMinutos: [number, number][] = barbero.huecos.map((h) => [
              minutosEnDia(h.iniciaEn, fecha, zona),
              minutosEnDia(h.terminaEn, fecha, zona),
            ]);

            const j: JornadaAgenda | null = barbero.jornada;
            const jInicio = j ? Math.max(inicioDia, minutosDeHora(j.inicio)) : null;
            const jFin = j ? Math.min(finDia, minutosDeHora(j.fin)) : null;

            return (
              <div
                key={barbero.barberoId}
                data-testid={`columna-${barbero.barberoId}`}
                data-motivo={barbero.motivo ?? 'TRABAJA'}
                className={cn(
                  'relative border-l border-borde',
                  j === null ? 'bg-fondo/80' : 'bg-superficie',
                )}
                style={{
                  height: alto,
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${ALTURA_ESPACIO - 1}px, var(--color-borde) ${ALTURA_ESPACIO - 1}px, var(--color-borde) ${ALTURA_ESPACIO}px)`,
                }}
              >
                {/* Franjas fuera de jornada */}
                {jInicio !== null && jInicio > inicioDia ? (
                  <div
                    aria-hidden="true"
                    data-testid="fuera-jornada-inicio"
                    style={{ top: 0, height: pxEnDia(jInicio, inicioDia) }}
                    className="pointer-events-none absolute inset-x-0 z-0 bg-fondo/85"
                  />
                ) : null}
                {jFin !== null && jFin < finDia ? (
                  <div
                    aria-hidden="true"
                    data-testid="fuera-jornada-fin"
                    style={{
                      top: pxEnDia(jFin, inicioDia),
                      height: pxEnDia(finDia, inicioDia) - pxEnDia(jFin, inicioDia),
                    }}
                    className="pointer-events-none absolute inset-x-0 z-0 bg-fondo/85"
                  />
                ) : null}

                {/* Franja sutil de tiempo pasado en el día de hoy */}
                {mostrarAhora && ahora !== null && ahora > inicioDia ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 z-[1] bg-fondo/40"
                    style={{ height: pxEnDia(ahora, inicioDia) }}
                  />
                ) : null}

                {/* Pausas */}
                {barbero.pausas.map((pausa) => {
                  const pInicio = Math.max(inicioDia, minutosDeHora(pausa.inicio));
                  const pFin = Math.min(finDia, minutosDeHora(pausa.fin));
                  if (pFin <= pInicio) return null;
                  return (
                    <div
                      key={`${pausa.inicio}-${pausa.fin}`}
                      data-testid="pausa-barbero"
                      style={{
                        top: pxEnDia(pInicio, inicioDia),
                        height: pxEnDia(pFin, inicioDia) - pxEnDia(pInicio, inicioDia),
                      }}
                      className="pointer-events-none absolute inset-x-0 z-[2] flex items-center justify-center border-y border-dashed border-borde-secundario/60 bg-fondo/90 px-2 text-xs font-medium text-texto-secundario"
                    >
                      {t.pausa}
                    </div>
                  );
                })}

                {/* Botones "+" solo donde cabe el bloque COMPLETO de 15 min dentro de un hueco de
                    la API, en inicio >= ahora y sin tarjeta encima (ajuste 4). */}
                {!esFechaPasada && huecosMinutos.length > 0
                  ? espacios
                      .filter((s) => {
                        if (esHoy && ahora !== null && s < ahora) return false;
                        const cabeEnHueco = huecosMinutos.some(
                          ([hi, hf]) => hi <= s && s + MINUTOS_POR_ESPACIO <= hf,
                        );
                        if (!cabeEnHueco) return false;
                        const tapadoPorTarjeta = rangosTarjetas.some(
                          ([ti, tf]) => ti < s + MINUTOS_POR_ESPACIO && tf > s,
                        );
                        return !tapadoPorTarjeta;
                      })
                      .map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-label={t.espacioLibre(barbero.nombreVisible, textoMinutos(s))}
                          onClick={() => alRegistrar(barbero.barberoId, textoMinutos(s))}
                          style={{ top: pxEnDia(s, inicioDia), height: ALTURA_ESPACIO }}
                          className="group absolute inset-x-0 z-[3] flex cursor-pointer items-center justify-center outline-none transition-colors duration-(--duracion-rapida) hover:bg-primario/10 focus-visible:z-20 focus-visible:bg-primario/10 focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-inset"
                        >
                          <Plus
                            aria-hidden="true"
                            strokeWidth={2}
                            className="size-4 text-primario opacity-0 transition-opacity duration-(--duracion-rapida) group-hover:opacity-100 group-focus-visible:opacity-100"
                          />
                        </button>
                      ))
                  : null}

                {/* Bloqueos recortados al rango visible */}
                {suyosBloqueos.map((b) => (
                  <BloqueBloqueo
                    key={b.id}
                    bloqueo={b}
                    fecha={fecha}
                    zona={zona}
                    inicioDia={inicioDia}
                    finDia={finDia}
                  />
                ))}

                {/* Tarjetas de citas */}
                {citasColumna.map((c) => {
                  const finMin = minutosEnDia(c.terminaEn, fecha, zona);
                  const esPasada = esFechaPasada || (esHoy && ahora !== null && finMin <= ahora);
                  return (
                    <BloqueCitaDia
                      key={c.id}
                      cita={c}
                      fecha={fecha}
                      zona={zona}
                      inicioDia={inicioDia}
                      ahoraMs={ahoraMs}
                      esPasada={esPasada}
                      esNueva={resaltadas.has(c.id)}
                      alAbrir={alAbrirCita}
                    />
                  );
                })}
              </div>
            );
          })}

          {/* Línea de "ahora": pasa por detrás de las tarjetas (z-[6] < z-10 de citas) */}
          {mostrarAhora && ahora !== null ? (
            <div
              role="img"
              data-testid="linea-ahora"
              aria-label={t.ahora(textoMinutos(ahora))}
              className="pointer-events-none absolute right-0 z-[6] h-0.5 bg-primario"
              style={{
                left: ANCHO_HORAS_PX,
                top: ALTURA_ENCABEZADO + pxEnDia(ahora, inicioDia),
              }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
