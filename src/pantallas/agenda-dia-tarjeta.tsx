// Tarjeta de cita en la vista Día de la Agenda (D-120, D-157, T10.365, T10.367):
// - Tres densidades según duración real: ≥ 30 min (máximo 3 líneas, «Por cerrar» en la línea del
//   estado; si ≥ 60 min escribe también la marca), 15–30 min (2 líneas) y ≤ 15 min (1 línea).
// - Estados con ícono + texto en D-120 desde agenda-estado.tsx.
// - Marcas en Día: solo AUSENCIAS («Suele faltar») y VOLVIO («Volvió después de tiempo»).
// - Anticipo: PENDIENTE con anticipo: null → «Anticipo vencido» (ajuste 1); vigente → «Falta el
//   anticipo · N min»; CONFIRMADA con anticipo pagado → «Confirmada · Anticipo pagado».
import { AlertTriangle, Clock3, RotateCcw } from 'lucide-react';

import type { CitaAgenda } from '@/api/contrato';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { resolverEstadoAnticipoPendiente } from '@/utilidades/reloj-anticipo';

import { ESTILO_ESTADO } from './agenda-estado';
import { horaLocal, MINUTOS_POR_ESPACIO, minutosEnDia } from './agenda-utilidades';

const t = textos.agenda;

export const ALTURA_ESPACIO = 36; // px por cada 15 min (30 min = 72 px, 20 min = 48 px, 15 min = 36 px)

export const pxEnDia = (minutos: number, inicioDia: number) =>
  ((minutos - inicioDia) / MINUTOS_POR_ESPACIO) * ALTURA_ESPACIO;

interface Props {
  cita: CitaAgenda;
  fecha: string;
  zona: string;
  inicioDia: number;
  ahoraMs: number;
  esPasada: boolean;
  esNueva: boolean;
  alAbrir: (id: string) => void;
}

function IconoMarcaDia({ marca, conTexto }: { marca: 'AUSENCIAS' | 'VOLVIO'; conTexto: boolean }) {
  const etiqueta = t.marcasDia[marca];
  const Icono = marca === 'AUSENCIAS' ? AlertTriangle : RotateCcw;
  const color = marca === 'AUSENCIAS' ? 'text-aviso' : 'text-texto-secundario';
  return (
    <span
      title={etiqueta}
      data-testid={`marca-dia-${marca.toLowerCase()}`}
      className={cn(
        'inline-flex shrink-0 items-center gap-1',
        conTexto ? 'text-xs font-medium' : '',
        color,
      )}
    >
      <Icono aria-hidden="true" strokeWidth={1.75} className="size-3.5 shrink-0" />
      <span className={conTexto ? 'truncate' : 'sr-only'}>{etiqueta}</span>
    </span>
  );
}

export function BloqueCitaDia({
  cita,
  fecha,
  zona,
  inicioDia,
  ahoraMs,
  esPasada,
  esNueva,
  alAbrir,
}: Props) {
  const inicio = minutosEnDia(cita.iniciaEn, fecha, zona);
  const finReal = minutosEnDia(cita.terminaEn, fecha, zona);
  const duracionMinutos = Math.max(finReal - inicio, MINUTOS_POR_ESPACIO);
  const fin = inicio + duracionMinutos;
  const alto = pxEnDia(fin, inicioDia) - pxEnDia(inicio, inicioDia);

  const esQuince = duracionMinutos <= 15;
  const esMedia = duracionMinutos > 15 && duracionMinutos < 30;
  const esAlta = duracionMinutos >= 60;

  const cliente = cita.cliente.nombre ?? t.sinNombre;
  const horaInicio = horaLocal(cita.iniciaEn, zona);
  const horaFin = horaLocal(cita.terminaEn, zona);
  const rangoHorario = `${horaInicio}–${horaFin}`;

  const marcaDia: 'AUSENCIAS' | 'VOLVIO' | null =
    cita.marcaCliente === 'AUSENCIAS' || cita.marcaCliente === 'VOLVIO' ? cita.marcaCliente : null;
  const textoMarcaDia = marcaDia ? t.marcasDia[marcaDia] : null;

  const estilo = ESTILO_ESTADO[cita.estado];
  const IconoEstado = estilo.Icono;

  // Texto y tono del estado + anticipo (ajuste 1: PENDIENTE con anticipo === null → Anticipo vencido).
  let textoEstadoLinea: string = t.estados[cita.estado];
  let textoEstadoAnuncio: string = t.estados[cita.estado];
  let claseEstado: string = estilo.texto;
  let IconoLinea = IconoEstado;

  if (cita.estado === 'PENDIENTE') {
    const estadoAnticipo = resolverEstadoAnticipoPendiente(cita, ahoraMs);
    if (estadoAnticipo.tipo === 'VENCIDO') {
      textoEstadoLinea = t.anticipo.vencido;
      textoEstadoAnuncio = t.anticipo.vencido;
      claseEstado = 'text-error';
      IconoLinea = Clock3;
    } else if (estadoAnticipo.tipo === 'VIGENTE') {
      textoEstadoLinea = t.anticipo.faltaConMinutos(estadoAnticipo.minutos);
      textoEstadoAnuncio = t.anticipo.faltaConMinutos(estadoAnticipo.minutos);
    } else {
      textoEstadoLinea = t.estados.PENDIENTE;
      textoEstadoAnuncio = t.estados.PENDIENTE;
    }
  } else if (cita.estado === 'CONFIRMADA') {
    const partesLinea: string[] = [t.estados.CONFIRMADA];
    const partesAnuncio: string[] = [t.estados.CONFIRMADA];
    if (cita.anticipo?.estado === 'PAGADO') {
      partesLinea.push(t.anticipo.pagado);
      partesAnuncio.push(t.anticipo.pagado);
    }
    if (cita.pendienteDeCierre) {
      partesLinea.push(t.porCerrar);
      partesAnuncio.push(t.porCerrar);
    }
    textoEstadoLinea = partesLinea.join(' · ');
    textoEstadoAnuncio = partesAnuncio.join(', ');
  } else if (cita.pendienteDeCierre) {
    textoEstadoLinea = `${t.estados[cita.estado]} · ${t.porCerrar}`;
    textoEstadoAnuncio = `${t.estados[cita.estado]}, ${t.porCerrar}`;
  }

  const estadoCompletoAnuncio = [textoEstadoAnuncio, textoMarcaDia].filter(Boolean).join(', ');
  const tituloHover = [
    cliente,
    `${rangoHorario} · ${cita.servicio.nombre}`,
    textoEstadoLinea,
    textoMarcaDia,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <button
      type="button"
      aria-label={t.citaEtiqueta(
        cliente,
        cita.servicio.nombre,
        cita.barbero.nombreVisible,
        horaInicio,
        horaFin,
        estadoCompletoAnuncio,
      )}
      title={tituloHover}
      onClick={() => alAbrir(cita.id)}
      data-cita-id={cita.id}
      data-estado={cita.estado}
      data-nueva={esNueva ? 'true' : undefined}
      data-pasada={esPasada ? 'true' : undefined}
      style={{ top: pxEnDia(inicio, inicioDia), height: alto }}
      className={cn(
        'absolute inset-x-1 z-10 flex min-w-0 cursor-pointer overflow-hidden rounded-chico border border-borde px-2 text-left outline-none transition-colors duration-(--duracion-rapida) ease-(--curva-salida) focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-tinta',
        estilo.tarjeta,
        esPasada && 'bg-fondo/90',
        esNueva && 'resumen-cita-nueva',
        esQuince ? 'items-center gap-1.5 py-0.5' : 'flex-col justify-center gap-0.5 py-1',
      )}
    >
      {esQuince ? (
        <>
          <span
            className={cn(
              tipografia.textoChico,
              'shrink-0 text-xs font-medium text-texto-secundario tabular-nums',
            )}
          >
            {horaInicio}
          </span>
          <span
            className={cn(
              tipografia.textoChico,
              'min-w-0 flex-1 truncate font-semibold text-tinta',
              cita.estado === 'CANCELADA' && 'line-through',
            )}
          >
            {cliente}
          </span>
          {marcaDia ? <IconoMarcaDia marca={marcaDia} conTexto={false} /> : null}
          <span className={cn('inline-flex shrink-0 items-center', claseEstado)}>
            <IconoLinea aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
            <span className="sr-only">{textoEstadoLinea}</span>
          </span>
        </>
      ) : esMedia ? (
        <>
          <span className="flex w-full min-w-0 items-center gap-1 leading-tight">
            <span
              className={cn(
                tipografia.textoChico,
                'min-w-0 flex-1 truncate font-semibold text-tinta',
                cita.estado === 'CANCELADA' && 'line-through',
              )}
            >
              {cliente}
            </span>
            {marcaDia ? <IconoMarcaDia marca={marcaDia} conTexto={false} /> : null}
          </span>
          <span className="flex w-full min-w-0 items-center gap-1.5 leading-tight">
            <span className="min-w-0 truncate text-xs text-texto-secundario tabular-nums">
              {rangoHorario}
            </span>
            <span className={cn('inline-flex shrink-0 items-center', claseEstado)}>
              <IconoLinea aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
              <span className="sr-only">{textoEstadoLinea}</span>
            </span>
          </span>
        </>
      ) : (
        <>
          <span className="flex w-full min-w-0 items-center gap-1 leading-tight">
            <span
              className={cn(
                tipografia.textoChico,
                'min-w-0 flex-1 truncate font-semibold text-tinta',
                cita.estado === 'CANCELADA' && 'line-through',
              )}
            >
              {cliente}
            </span>
            {marcaDia && !esAlta ? <IconoMarcaDia marca={marcaDia} conTexto={false} /> : null}
          </span>
          <span className="block w-full min-w-0 truncate text-xs leading-tight text-texto-secundario tabular-nums">
            {rangoHorario} · {cita.servicio.nombre}
          </span>
          <span
            data-testid="estado-tarjeta-dia"
            className={cn(
              'flex w-full min-w-0 items-center gap-1 text-xs leading-tight font-semibold',
              claseEstado,
            )}
          >
            <IconoLinea aria-hidden="true" strokeWidth={1.75} className="size-3.5 shrink-0" />
            <span className="min-w-0 truncate">
              {cita.pendienteDeCierre && cita.estado === 'CONFIRMADA' ? (
                <>
                  <span>
                    {cita.anticipo?.estado === 'PAGADO'
                      ? t.anticipo.confirmadaPagado
                      : t.estados.CONFIRMADA}
                  </span>
                  <span className="text-aviso"> · {t.porCerrar}</span>
                </>
              ) : (
                textoEstadoLinea
              )}
            </span>
          </span>
          {marcaDia && esAlta ? <IconoMarcaDia marca={marcaDia} conTexto /> : null}
        </>
      )}
    </button>
  );
}
