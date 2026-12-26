// Bloque "Próximas citas" del Resumen (D-156, T10.362, T10.363):
// - Hasta 5 citas: hora (y día si no es hoy), cliente, servicio, barbero, precio y estado con color
//   y texto ("Confirmada" + "Anticipo pagado" discreto, o "Anticipo pendiente · vence en N min"
//   actualizado con reloj local incluso sin red; al vencer muestra "Anticipo vencido" y solicita
//   refresco una sola vez por cita).
// - Toda la fila abre /agenda/citas/:id?vista=dia&fecha=<fechaCita>&desde=resumen.
// - Resalta un instante las citas recién llegadas solo en actualizaciones de la misma barbería.
import { CheckCircle2, Clock3 } from 'lucide-react';
import { DateTime } from 'luxon';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import type { CitaProximaResumen } from '@/api/contrato';
import { Card } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

const r = textos.resumen;
const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;
const MAXIMO_PROXIMAS = 5;
const TICK_RELOJ_LOCAL_MS = 10_000;
const DURACION_RESALTE_MS = 1200;

function etiquetaHoraProxima(iso: string, fechaHoy: string, zonaHoraria: string): string {
  const local = aFechaHoraLocal(iso, zonaHoraria);
  if (local.fecha === fechaHoy) return local.hora;
  const dia = DateTime.fromISO(local.fecha, { zone: zonaHoraria });
  const nombre = DIAS_CORTOS[dia.weekday - 1] ?? '';
  return `${nombre} ${dia.day} · ${local.hora}`;
}

interface Props {
  barberiaId: string;
  fechaHoy: string;
  zonaHoraria: string;
  citasHoySinCanceladas: number;
  proximas: readonly CitaProximaResumen[];
  alVencerAnticipo: () => void;
  refTitulo?: RefObject<HTMLHeadingElement | null>;
  className?: string;
}

export function BloqueProximasResumen({
  barberiaId,
  fechaHoy,
  zonaHoraria,
  citasHoySinCanceladas,
  proximas,
  alVencerAnticipo,
  refTitulo,
  className,
}: Props) {
  const visibles = proximas.slice(0, MAXIMO_PROXIMAS);
  const hayPendienteConVencimiento = visibles.some(
    (c) => c.estado === 'PENDIENTE' && c.anticipo?.estado === 'PENDIENTE' && c.anticipo.venceEn,
  );

  // Reloj local para recalcular "vence en N min" incluso sin conexión (ajuste 3).
  const [ahoraMs, setAhoraMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!hayPendienteConVencimiento) return;
    const intervalo = setInterval(() => setAhoraMs(Date.now()), TICK_RELOJ_LOCAL_MS);
    return () => clearInterval(intervalo);
  }, [hayPendienteConVencimiento]);

  // Refresco único cuando un anticipo vence mientras miras la pantalla (nunca en bucle).
  const vencidasNotificadas = useRef<Set<string>>(new Set());
  const refAlVencer = useRef(alVencerAnticipo);
  useEffect(() => {
    refAlVencer.current = alVencerAnticipo;
  }, [alVencerAnticipo]);

  useEffect(() => {
    let debeRefrescar = false;
    for (const cita of visibles) {
      if (
        cita.estado === 'PENDIENTE' &&
        cita.anticipo?.estado === 'PENDIENTE' &&
        cita.anticipo.venceEn
      ) {
        const venceMs = Date.parse(cita.anticipo.venceEn);
        if (
          Number.isFinite(venceMs) &&
          venceMs <= ahoraMs &&
          !vencidasNotificadas.current.has(cita.id)
        ) {
          vencidasNotificadas.current.add(cita.id);
          debeRefrescar = true;
        }
      }
    }
    if (debeRefrescar) {
      refAlVencer.current();
    }
  }, [visibles, ahoraMs]);

  // Resalta citas nuevas SOLO en actualizaciones de la misma barbería (nunca en primera carga ni
  // al cambiar de barbería).
  const estadoVistos = useRef<{ barberiaId: string; ids: Set<string> } | null>(null);
  const [resaltadas, setResaltadas] = useState<Set<string>>(() => new Set());
  const firmaProximas = visibles.map((c) => c.id).join(',');

  useEffect(() => {
    const idsActuales = firmaProximas ? firmaProximas.split(',') : [];
    if (!estadoVistos.current || estadoVistos.current.barberiaId !== barberiaId) {
      estadoVistos.current = { barberiaId, ids: new Set(idsActuales) };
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
  }, [barberiaId, firmaProximas]);

  return (
    <section
      aria-labelledby="titulo-proximas"
      data-testid="bloque-proximas"
      className={cn('grid min-w-0 content-start gap-2', className)}
    >
      <div className="flex min-h-9 items-center">
        <h2
          id="titulo-proximas"
          ref={refTitulo}
          tabIndex={-1}
          className={cn(tipografia.subtitulo, 'text-tinta outline-none')}
        >
          {r.proximas}
        </h2>
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        {citasHoySinCanceladas === 0 ? (
          <div className={cn('px-4 py-3', visibles.length > 0 && 'border-b border-borde')}>
            <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{r.hoySinCitas}</p>
            {visibles.length > 0 ? (
              <p className={cn(tipografia.etiqueta, 'mt-2 text-texto-secundario')}>
                {r.siguienteCita}
              </p>
            ) : null}
          </div>
        ) : null}

        {visibles.length === 0 ? (
          citasHoySinCanceladas > 0 ? (
            <p className={cn(tipografia.cuerpo, 'px-4 py-3 text-texto-secundario')}>
              {r.sinProximas}
            </p>
          ) : null
        ) : (
          <ul className="divide-y divide-borde">
            {visibles.map((cita) => {
              const local = aFechaHoraLocal(cita.iniciaEn, zonaHoraria);
              const fechaCita = local.fecha || fechaHoy;
              const horaTexto = etiquetaHoraProxima(cita.iniciaEn, fechaHoy, zonaHoraria);
              const cliente = cita.cliente.nombre ?? r.sinNombre;
              const destino = `/agenda/citas/${cita.id}?vista=dia&fecha=${encodeURIComponent(fechaCita)}&desde=resumen`;
              const esNueva = resaltadas.has(cita.id);

              let nodoEstado: React.ReactNode;
              if (cita.estado === 'PENDIENTE') {
                const venceEn =
                  cita.anticipo?.estado === 'PENDIENTE' ? cita.anticipo.venceEn : null;
                if (venceEn) {
                  const venceMs = Date.parse(venceEn);
                  const restanteMs = Number.isFinite(venceMs) ? venceMs - ahoraMs : 0;
                  if (restanteMs <= 0) {
                    nodoEstado = (
                      <span
                        className={cn(
                          tipografia.textoChico,
                          'inline-flex items-center gap-1 font-medium text-error',
                        )}
                      >
                        <Clock3
                          aria-hidden="true"
                          strokeWidth={1.75}
                          className="size-3.5 shrink-0"
                        />
                        {r.anticipoVencido}
                      </span>
                    );
                  } else {
                    const minutos = Math.max(1, Math.ceil(restanteMs / 60_000));
                    nodoEstado = (
                      <span
                        className={cn(
                          tipografia.textoChico,
                          'inline-flex items-center gap-1 font-medium text-aviso tabular-nums',
                        )}
                      >
                        <Clock3
                          aria-hidden="true"
                          strokeWidth={1.75}
                          className="size-3.5 shrink-0"
                        />
                        {r.anticipoPendienteVence(minutos)}
                      </span>
                    );
                  }
                } else {
                  nodoEstado = (
                    <span
                      className={cn(
                        tipografia.textoChico,
                        'inline-flex items-center gap-1 font-medium text-aviso',
                      )}
                    >
                      <Clock3 aria-hidden="true" strokeWidth={1.75} className="size-3.5 shrink-0" />
                      {r.anticipoPendiente}
                    </span>
                  );
                }
              } else {
                nodoEstado = (
                  <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span
                      className={cn(
                        tipografia.textoChico,
                        'inline-flex items-center gap-1 font-medium text-exito',
                      )}
                    >
                      <CheckCircle2
                        aria-hidden="true"
                        strokeWidth={1.75}
                        className="size-3.5 shrink-0"
                      />
                      {r.estadoConfirmada}
                    </span>
                    {cita.anticipo?.estado === 'PAGADO' ? (
                      <span className={cn(tipografia.textoChico, 'text-xs text-texto-secundario')}>
                        {r.anticipoPagado}
                      </span>
                    ) : null}
                  </span>
                );
              }

              return (
                <li
                  key={cita.id}
                  data-nueva={esNueva ? 'true' : undefined}
                  className={cn(esNueva && 'resumen-cita-nueva')}
                >
                  <Link
                    to={destino}
                    data-cita-id={cita.id}
                    className="grid min-w-0 gap-1 px-4 py-3 text-left transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none hover:bg-fondo focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-inset"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={cn(
                          tipografia.textoChico,
                          'font-semibold whitespace-nowrap text-tinta tabular-nums',
                        )}
                      >
                        {horaTexto}
                      </span>
                      <span
                        className={cn(
                          tipografia.textoChico,
                          'shrink-0 font-semibold text-tinta tabular-nums',
                        )}
                      >
                        ${cita.precioReserva}
                      </span>
                    </div>
                    <p className={cn(tipografia.cuerpoFuerte, 'truncate text-tinta')}>{cliente}</p>
                    <p className={cn(tipografia.textoChico, 'truncate text-texto-secundario')}>
                      {cita.servicio.nombre} · {cita.barbero.nombreVisible}
                    </p>
                    <div className="pt-0.5">{nodoEstado}</div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}
