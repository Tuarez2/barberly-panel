// Reloj local para citas PENDIENTE con plazo de anticipo (D-156, D-157, T10.365):
// - Compartido entre Resumen (Próximas) y Agenda (vista Día).
// - Recalcula los minutos restantes en el navegador aunque no haya red.
// - Al vencer mientras se mira la pantalla, solicita refresco UNA sola vez por cita.
// - Una cita que ya llegó de la API con anticipo === null NO dispara recarga (ajuste 1).
import { useEffect, useRef, useState } from 'react';

import type { AnticipoCitaResumen, EstadoCita } from '@/api/contrato';

const TICK_RELOJ_LOCAL_MS = 10_000;

export interface CitaConAnticipoObservada {
  id: string;
  estado: EstadoCita;
  anticipo?: AnticipoCitaResumen | null;
}

export type EstadoTiempoAnticipo =
  { tipo: 'VENCIDO' } | { tipo: 'VIGENTE'; minutos: number } | { tipo: 'SIN_PLAZO' };

export function resolverEstadoAnticipoPendiente(
  cita: CitaConAnticipoObservada,
  ahoraMs: number,
): EstadoTiempoAnticipo {
  if (cita.anticipo === null) return { tipo: 'VENCIDO' };
  if (cita.anticipo?.estado === 'PENDIENTE') {
    if (!cita.anticipo.venceEn) return { tipo: 'SIN_PLAZO' };
    const venceMs = Date.parse(cita.anticipo.venceEn);
    const restanteMs = Number.isFinite(venceMs) ? venceMs - ahoraMs : 0;
    if (restanteMs <= 0) return { tipo: 'VENCIDO' };
    return { tipo: 'VIGENTE', minutos: Math.max(1, Math.ceil(restanteMs / 60_000)) };
  }
  return { tipo: 'SIN_PLAZO' };
}

export function useRelojAnticipos(
  citas: readonly CitaConAnticipoObservada[],
  alVencer: () => void,
): number {
  const hayPendienteConVencimiento = citas.some(
    (c) => c.estado === 'PENDIENTE' && c.anticipo?.estado === 'PENDIENTE' && c.anticipo.venceEn,
  );

  const [ahoraMs, setAhoraMs] = useState<number>(() => Date.now());
  useEffect(() => {
    if (!hayPendienteConVencimiento) return;
    const intervalo = setInterval(() => setAhoraMs(Date.now()), TICK_RELOJ_LOCAL_MS);
    return () => clearInterval(intervalo);
  }, [hayPendienteConVencimiento]);

  const vencidasNotificadas = useRef<Set<string>>(new Set());
  const refAlVencer = useRef(alVencer);
  useEffect(() => {
    refAlVencer.current = alVencer;
  }, [alVencer]);

  useEffect(() => {
    let debeRefrescar = false;
    for (const cita of citas) {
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
  }, [citas, ahoraMs]);

  return ahoraMs;
}
