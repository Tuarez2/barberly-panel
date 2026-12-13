// Vista Día de la Agenda (AGE-01, AGE-02, AGE-11): una columna por barbero activo, línea de tiempo
// cada 15 min desde la apertura del horario general del día, citas coloreadas por estado, bloqueos
// en gris y la franja "ahora" (con auto-scroll inicial) solo si la fecha es hoy en la zona de la barbería.
import { useEffect, useRef, useState } from 'react';

import type { Bloqueo, CitaAgenda, DiaAgenda, EstadoCita } from '@/api/contrato';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { InsigniaEstado, IndicadorPorCerrar } from './agenda-estado';
import type { BarberoColumna } from './agenda-controles';
import {
  horaLocal,
  MINUTOS_DEL_DIA,
  MINUTOS_POR_ESPACIO,
  minutosAhora,
  minutosEnDia,
  textoMinutos,
} from './agenda-utilidades';

const t = textos.agenda;
const ALTURA_ESPACIO = 32; // px por cada 15 min
const ALTURA_ENCABEZADO = 40; // px (h-10) del encabezado de barberos
const MARGEN_SCROLL_AHORA = 96; // px de contexto sobre la línea de "ahora"
const ANCHO_HORAS = '4rem';
const INICIO_MINIMO = 8 * 60;
const FIN_MINIMO = 20 * 60;

function minutosDeHora(hora: string): number {
  const [h, m] = hora.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

interface HorarioDiaGeneral {
  horaApertura: string;
  horaCierre: string;
}

interface Props {
  fecha: string;
  zona: string;
  barberos: BarberoColumna[];
  dia: DiaAgenda | undefined;
  horarioDia?: HorarioDiaGeneral | null;
  estado: EstadoCita | null;
  esHoy: boolean;
  alRegistrar: (barberoId: string, hora: string) => void;
  alAbrirCita: (citaId: string) => void;
}

const px = (minutos: number, inicio: number) =>
  ((minutos - inicio) / MINUTOS_POR_ESPACIO) * ALTURA_ESPACIO;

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

function BloqueCita({
  cita,
  fecha,
  zona,
  inicioDia,
  alAbrir,
}: {
  cita: CitaAgenda;
  fecha: string;
  zona: string;
  inicioDia: number;
  alAbrir: (id: string) => void;
}) {
  const inicio = minutosEnDia(cita.iniciaEn, fecha, zona);
  const fin = Math.max(minutosEnDia(cita.terminaEn, fecha, zona), inicio + MINUTOS_POR_ESPACIO);
  const alto = px(fin, inicioDia) - px(inicio, inicioDia);
  const compacto = alto <= ALTURA_ESPACIO;
  const cliente = cita.cliente.nombre ?? t.sinNombre;
  const horaInicio = horaLocal(cita.iniciaEn, zona);
  const horaFin = horaLocal(cita.terminaEn, zona);
  return (
    <button
      type="button"
      aria-label={t.citaEtiqueta(
        cliente,
        cita.servicio.nombre,
        cita.barbero.nombreVisible,
        horaInicio,
        horaFin,
        t.estados[cita.estado] + (cita.pendienteDeCierre ? `, ${t.porCerrar}` : ''),
      )}
      onClick={() => alAbrir(cita.id)}
      data-cita-id={cita.id}
      style={{ top: px(inicio, inicioDia), height: alto }}
      className={cn(
        'absolute inset-x-1 z-10 flex cursor-pointer gap-1 overflow-hidden rounded-chico border border-borde bg-superficie px-2 py-0.5 text-left outline-none transition-colors duration-(--duracion-rapida) ease-(--curva-salida) hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring',
        compacto ? 'items-center' : 'flex-col',
        cita.estado === 'CANCELADA' && 'opacity-75',
      )}
    >
      <span className="flex min-w-0 items-center gap-1">
        <span className={cn(tipografia.cuerpoFuerte, 'min-w-0 flex-1 truncate text-tinta')}>
          {compacto ? `${horaInicio} ` : null}
          <span className={cita.estado === 'CANCELADA' ? 'line-through' : undefined}>
            {cliente}
          </span>
        </span>
        <InsigniaEstado estado={cita.estado} soloIcono={alto < ALTURA_ESPACIO * 3} />
      </span>
      {compacto ? null : (
        <>
          <span className={cn(tipografia.textoChico, 'truncate text-texto-secundario')}>
            {horaInicio} · {cita.servicio.nombre}
          </span>
          {cita.pendienteDeCierre ? <IndicadorPorCerrar /> : null}
        </>
      )}
    </button>
  );
}

function BloqueBloqueo({
  bloqueo,
  fecha,
  zona,
  inicioDia,
}: {
  bloqueo: Bloqueo;
  fecha: string;
  zona: string;
  inicioDia: number;
}) {
  const inicio = minutosEnDia(bloqueo.iniciaEn, fecha, zona);
  const fin = minutosEnDia(bloqueo.terminaEn, fecha, zona);
  return (
    <div
      data-testid="bloqueo"
      style={{
        top: px(inicio, inicioDia),
        height: Math.max(px(fin, inicioDia) - px(inicio, inicioDia), ALTURA_ESPACIO),
      }}
      className="absolute inset-x-1 z-10 overflow-hidden rounded-chico border border-borde bg-borde/70 px-2 py-0.5 text-texto-secundario"
    >
      <p className={cn(tipografia.cuerpoFuerte, 'truncate')}>
        {t.bloqueadoHasta(horaLocal(bloqueo.terminaEn, zona))}
      </p>
      {bloqueo.motivo ? (
        <p className={cn(tipografia.textoChico, 'truncate')}>{bloqueo.motivo}</p>
      ) : null}
    </div>
  );
}

export function AgendaDia({
  fecha,
  zona,
  barberos,
  dia,
  horarioDia = null,
  estado,
  esHoy,
  alRegistrar,
  alAbrirCita,
}: Props) {
  const ahora = useMinutosAhora(zona, esHoy);
  const contenedorRef = useRef<HTMLDivElement>(null);
  const desplazadaFecha = useRef<string | null>(null);
  const citas = dia?.citas ?? [];
  const bloqueos = dia?.bloqueos ?? [];

  const extremos = [
    ...citas.map((c) => [
      minutosEnDia(c.iniciaEn, fecha, zona),
      minutosEnDia(c.terminaEn, fecha, zona),
    ]),
    ...bloqueos.map((b) => [
      minutosEnDia(b.iniciaEn, fecha, zona),
      minutosEnDia(b.terminaEn, fecha, zona),
    ]),
  ];
  const inicioBase = horarioDia
    ? Math.floor(minutosDeHora(horarioDia.horaApertura) / 60) * 60
    : INICIO_MINIMO;
  const finBase = horarioDia
    ? Math.max(Math.ceil(minutosDeHora(horarioDia.horaCierre) / 60) * 60, inicioBase + 60)
    : FIN_MINIMO;
  const inicioDia = Math.min(
    inicioBase,
    ...extremos.map(([i]) => Math.floor((i ?? inicioBase) / 60) * 60),
  );
  const finDia = Math.min(
    MINUTOS_DEL_DIA,
    Math.max(finBase, ...extremos.map(([, f]) => Math.ceil((f ?? finBase) / 60) * 60)),
  );

  // Desplaza una sola vez a la hora actual al entrar en Hoy, respetando prefers-reduced-motion.
  useEffect(() => {
    if (!esHoy) {
      desplazadaFecha.current = null;
      return;
    }
    if (ahora === null || ahora < inicioDia || ahora > finDia) return;
    if (desplazadaFecha.current === fecha) return;
    const contenedor = contenedorRef.current;
    if (!contenedor) return;
    desplazadaFecha.current = fecha;
    const destino = Math.max(0, ALTURA_ENCABEZADO + px(ahora, inicioDia) - MARGEN_SCROLL_AHORA);
    const reducir =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof contenedor.scrollTo === 'function') {
      contenedor.scrollTo({ top: destino, behavior: reducir ? 'auto' : 'smooth' });
    } else {
      contenedor.scrollTop = destino;
    }
  }, [esHoy, fecha, ahora, inicioDia, finDia]);

  const espacios = Array.from(
    { length: (finDia - inicioDia) / MINUTOS_POR_ESPACIO },
    (_, i) => inicioDia + i * MINUTOS_POR_ESPACIO,
  );
  const alto = espacios.length * ALTURA_ESPACIO;
  const horas = espacios.filter((m) => m % 60 === 0);

  const visibles = citas.filter((c) =>
    estado === null ? c.estado !== 'CANCELADA' : c.estado === estado,
  );
  const ocupan = citas.filter((c) => c.estado !== 'CANCELADA');

  return (
    <div className="grid gap-3">
      {citas.length === 0 ? (
        <p role="status" className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
          {t.sinCitasDia}
        </p>
      ) : null}
      <div
        ref={contenedorRef}
        data-testid="agenda-dia"
        className="max-h-[70vh] overflow-auto rounded-tarjeta border border-borde bg-superficie"
      >
        <div
          className="relative grid min-w-max"
          style={{
            gridTemplateColumns: `${ANCHO_HORAS} repeat(${barberos.length}, minmax(10rem, 1fr))`,
          }}
        >
          <div className="sticky top-0 z-20 h-10 border-b border-borde bg-superficie" />
          {barberos.map((barbero) => (
            <h2
              key={barbero.id}
              className={cn(
                tipografia.cuerpoFuerte,
                'sticky top-0 z-20 h-10 truncate border-b border-l border-borde bg-superficie px-3 py-2 text-tinta',
              )}
            >
              {barbero.nombre}
            </h2>
          ))}

          <div className="relative" style={{ height: alto }} aria-hidden="true">
            {horas.map((minutos) => (
              <span
                key={minutos}
                className={cn(
                  tipografia.textoChico,
                  'absolute right-2 -translate-y-1/2 text-texto-secundario',
                )}
                style={{ top: px(minutos, inicioDia) + (minutos === inicioDia ? 8 : 0) }}
              >
                {textoMinutos(minutos)}
              </span>
            ))}
          </div>

          {barberos.map((barbero) => {
            const suyas = ocupan.filter((c) => c.barbero.id === barbero.id);
            const suyosBloqueos = bloqueos.filter(
              (b) => b.barberoId === null || b.barberoId === barbero.id,
            );
            const rangos = [
              ...suyas.map((c) => [
                minutosEnDia(c.iniciaEn, fecha, zona),
                minutosEnDia(c.terminaEn, fecha, zona),
              ]),
              ...suyosBloqueos.map((b) => [
                minutosEnDia(b.iniciaEn, fecha, zona),
                minutosEnDia(b.terminaEn, fecha, zona),
              ]),
            ] as [number, number][];
            return (
              <div
                key={barbero.id}
                data-testid={`columna-${barbero.id}`}
                className="relative border-l border-borde"
                style={{
                  height: alto,
                  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${ALTURA_ESPACIO - 1}px, var(--color-borde) ${ALTURA_ESPACIO - 1}px, var(--color-borde) ${ALTURA_ESPACIO}px)`,
                }}
              >
                {espacios
                  .filter((s) => !rangos.some(([i, f]) => i < s + MINUTOS_POR_ESPACIO && f > s))
                  .map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-label={t.espacioLibre(barbero.nombre, textoMinutos(s))}
                      onClick={() => alRegistrar(barbero.id, textoMinutos(s))}
                      style={{ top: px(s, inicioDia), height: ALTURA_ESPACIO }}
                      className="absolute inset-x-0 cursor-pointer outline-none hover:bg-primario/10 focus-visible:z-20 focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
                    />
                  ))}
                {suyosBloqueos.map((b) => (
                  <BloqueBloqueo
                    key={b.id}
                    bloqueo={b}
                    fecha={fecha}
                    zona={zona}
                    inicioDia={inicioDia}
                  />
                ))}
                {visibles
                  .filter((c) => c.barbero.id === barbero.id)
                  .map((c) => (
                    <BloqueCita
                      key={c.id}
                      cita={c}
                      fecha={fecha}
                      zona={zona}
                      inicioDia={inicioDia}
                      alAbrir={alAbrirCita}
                    />
                  ))}
              </div>
            );
          })}
          {ahora !== null && ahora >= inicioDia && ahora <= finDia ? (
            <div
              role="img"
              data-testid="linea-ahora"
              aria-label={t.ahora(textoMinutos(ahora))}
              className="pointer-events-none absolute inset-x-0 z-30 h-0.5 bg-primario"
              style={{ top: ALTURA_ENCABEZADO + px(ahora, inicioDia) }}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
