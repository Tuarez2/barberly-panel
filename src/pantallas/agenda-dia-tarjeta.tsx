// Tarjeta de cita en la vista Día de la Agenda (D-120, D-157, T10.365, T10.367):
// - Fondo base opaco (`bg-superficie`) con tinte encima para que las líneas de 15 min nunca la
//   crucen (en claro, oscuro y tarjetas pasadas).
// - Tres densidades según duración real: ≥ 30 min (máximo 3 líneas, «Por cerrar» en la línea del
//   estado; ≥ 45 min alineado arriba; ≥ 60 min escribe también la marca), 15–30 min (2 líneas) y
//   ≤ 15 min (1 línea).
// - Container query (@container) sobre el ancho REAL de la tarjeta: ancha (≥ 184 px) muestra texto
//   largo («Falta el anticipo · 25 min», «Anticipo vencido», «Confirmada · Anticipo pagado»);
//   angosta muestra texto corto («Anticipo 25 min», «Vencido», «Confirmada» + ícono de pago).
// - `title` y `aria-label` llevan siempre el texto completo una sola vez.
import { AlertTriangle, BadgeCheck, Clock3, RotateCcw } from 'lucide-react';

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
  const alinearArriba = duracionMinutos >= 45;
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

  // Texto largo (tarjeta ancha ≥ 184 px, title y aria-label) y corto (tarjeta angosta < 184 px).
  let textoEstadoLargo: string = t.estados[cita.estado];
  let textoEstadoCorto: string = t.estados[cita.estado];
  let textoEstadoAnuncio: string = t.estados[cita.estado];
  let claseEstado: string = estilo.texto;
  let IconoLinea = IconoEstado;
  let tieneAnticipoPagado = false;

  if (cita.estado === 'PENDIENTE') {
    const estadoAnticipo = resolverEstadoAnticipoPendiente(cita, ahoraMs);
    if (estadoAnticipo.tipo === 'VENCIDO') {
      textoEstadoLargo = t.anticipo.vencido;
      textoEstadoCorto = t.anticipo.cortoVencido;
      textoEstadoAnuncio = t.anticipo.vencido;
      claseEstado = 'text-error';
      IconoLinea = Clock3;
    } else if (estadoAnticipo.tipo === 'VIGENTE') {
      textoEstadoLargo = t.anticipo.faltaConMinutos(estadoAnticipo.minutos);
      textoEstadoCorto = t.anticipo.cortoConMinutos(estadoAnticipo.minutos);
      textoEstadoAnuncio = textoEstadoLargo;
    } else {
      textoEstadoLargo = t.estados.PENDIENTE;
      textoEstadoCorto = t.estados.PENDIENTE;
      textoEstadoAnuncio = t.estados.PENDIENTE;
    }
  } else if (cita.estado === 'CONFIRMADA') {
    tieneAnticipoPagado = cita.anticipo?.estado === 'PAGADO';
    const partesLargo: string[] = [t.estados.CONFIRMADA];
    const partesAnuncio: string[] = [t.estados.CONFIRMADA];
    if (tieneAnticipoPagado) {
      partesLargo.push(t.anticipo.pagado);
      partesAnuncio.push(t.anticipo.pagado);
    }
    if (cita.pendienteDeCierre) {
      partesLargo.push(t.porCerrar);
      partesAnuncio.push(t.porCerrar);
    }
    textoEstadoLargo = partesLargo.join(' · ');
    textoEstadoCorto = cita.pendienteDeCierre
      ? `${t.estados.CONFIRMADA} · ${t.porCerrar}`
      : t.estados.CONFIRMADA;
    textoEstadoAnuncio = partesAnuncio.join(', ');
  } else if (cita.pendienteDeCierre) {
    textoEstadoLargo = `${t.estados[cita.estado]} · ${t.porCerrar}`;
    textoEstadoCorto = textoEstadoLargo;
    textoEstadoAnuncio = `${t.estados[cita.estado]}, ${t.porCerrar}`;
  }

  const estadoCompletoAnuncio = [textoEstadoAnuncio, textoMarcaDia].filter(Boolean).join(', ');
  const tituloHover = [
    cliente,
    `${rangoHorario} · ${cita.servicio.nombre}`,
    textoEstadoLargo,
    textoMarcaDia,
  ]
    .filter(Boolean)
    .join(' · ');

  const tieneVarianteCorta = textoEstadoCorto !== textoEstadoLargo || tieneAnticipoPagado;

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
        '@container group/cita absolute inset-x-1 z-10 flex min-w-0 cursor-pointer overflow-hidden rounded-chico border border-borde bg-superficie px-1.5 text-left outline-none transition-colors duration-(--duracion-rapida) ease-(--curva-salida) focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-tinta',
        estilo.bordeTarjeta,
        esQuince
          ? 'items-center gap-1 py-0.5'
          : cn('flex-col gap-0.5 py-1', alinearArriba ? 'justify-start' : 'justify-center'),
      )}
    >
      {/* Capa de tinte encima del fondo opaco bg-superficie: las líneas de 15 min nunca traspasan */}
      <span
        aria-hidden="true"
        data-testid="fondo-opaco-cita"
        className={cn(
          'pointer-events-none absolute inset-0 transition-colors duration-(--duracion-rapida) ease-(--curva-salida)',
          estilo.tinteTarjeta,
          esNueva && 'resumen-cita-nueva',
        )}
      />
      {esPasada ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-fondo/45" />
      ) : null}

      {esQuince ? (
        <span className="relative z-10 flex w-full min-w-0 items-center gap-1">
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
          <span aria-hidden="true" className={cn('inline-flex shrink-0 items-center', claseEstado)}>
            <IconoLinea strokeWidth={1.75} className="size-3.5" />
          </span>
        </span>
      ) : esMedia ? (
        <>
          <span className="relative z-10 flex w-full min-w-0 items-center gap-1 leading-tight">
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
          <span className="relative z-10 flex w-full min-w-0 items-center gap-1 leading-tight">
            <span className="min-w-0 truncate text-xs text-texto-secundario tabular-nums">
              {rangoHorario}
            </span>
            <span
              aria-hidden="true"
              className={cn('inline-flex shrink-0 items-center', claseEstado)}
            >
              <IconoLinea strokeWidth={1.75} className="size-3.5" />
            </span>
          </span>
        </>
      ) : (
        <>
          <span className="relative z-10 flex w-full min-w-0 items-center gap-1 leading-tight">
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
          <span className="relative z-10 block w-full min-w-0 truncate text-xs leading-tight text-texto-secundario tabular-nums">
            {rangoHorario} · {cita.servicio.nombre}
          </span>
          <span
            data-testid="estado-tarjeta-dia"
            className={cn(
              'relative z-10 flex w-full min-w-0 items-center gap-1 text-xs leading-tight font-semibold',
              claseEstado,
            )}
          >
            <IconoLinea aria-hidden="true" strokeWidth={1.75} className="size-3.5 shrink-0" />
            {tieneVarianteCorta ? (
              <>
                <span
                  data-testid="estado-largo"
                  className="hidden min-w-0 truncate @[184px]:inline"
                >
                  {cita.pendienteDeCierre && cita.estado === 'CONFIRMADA' ? (
                    <>
                      <span>
                        {tieneAnticipoPagado ? t.anticipo.confirmadaPagado : t.estados.CONFIRMADA}
                      </span>
                      <span className="text-aviso"> · {t.porCerrar}</span>
                    </>
                  ) : (
                    textoEstadoLargo
                  )}
                </span>
                <span
                  data-testid="estado-corto"
                  className="inline-flex min-w-0 items-center gap-1 @[184px]:hidden"
                >
                  <span className="min-w-0 truncate tabular-nums">
                    {cita.pendienteDeCierre && cita.estado === 'CONFIRMADA' ? (
                      <>
                        <span>{t.estados.CONFIRMADA}</span>
                        <span className="text-aviso"> · {t.porCerrar}</span>
                      </>
                    ) : (
                      textoEstadoCorto
                    )}
                  </span>
                  {tieneAnticipoPagado ? (
                    <BadgeCheck
                      aria-hidden="true"
                      data-testid="icono-anticipo-pagado"
                      strokeWidth={2}
                      className="size-3 shrink-0 text-exito"
                    />
                  ) : null}
                </span>
              </>
            ) : (
              <span className="min-w-0 truncate">{textoEstadoLargo}</span>
            )}
          </span>
          {marcaDia && esAlta ? (
            <span className="relative z-10">
              <IconoMarcaDia marca={marcaDia} conTexto />
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}
