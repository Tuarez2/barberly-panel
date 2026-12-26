// Actualización periódica solo con la pestaña visible (D-156, T10.362):
// - Un único temporizador de 30 s por pantalla, detenido al salir o al ocultar la pestaña.
// - Al volver a visible refresca una vez; nunca solapa una petición que sigue en curso.
// - Clasifica fallos para conservar los datos visibles solo ante red, 5xx o 429 (nunca 401/403/404).
import { DateTime } from 'luxon';
import { useEffect, useRef } from 'react';

import { ErrorApi } from '@/api/cliente';

export const INTERVALO_ACTUALIZACION_PANEL_MS = 30_000;

export type MotivoFalloActualizacion = 'sin_conexion' | 'servidor';

export function clasificarFalloActualizacion(error: unknown): MotivoFalloActualizacion | null {
  if (error instanceof ErrorApi) {
    if (error.codigo === 'SIN_CONEXION' || error.http === 0) return 'sin_conexion';
    if (error.http === 429 || error.http >= 500) return 'servidor';
    return null;
  }
  if (error !== null && error !== undefined) {
    return 'sin_conexion';
  }
  return null;
}

export function horaDeDatos(marcaTiempoMs: number, zonaHoraria?: string): string {
  const dt = zonaHoraria
    ? DateTime.fromMillis(marcaTiempoMs, { zone: zonaHoraria })
    : DateTime.fromMillis(marcaTiempoMs);
  return dt.isValid ? dt.toFormat('HH:mm') : '';
}

interface OpcionesActualizacion {
  activo: boolean;
  intervaloMs?: number;
}

export function useActualizacionVisible(
  alActualizar: () => void,
  { activo, intervaloMs = INTERVALO_ACTUALIZACION_PANEL_MS }: OpcionesActualizacion,
): void {
  const refCallback = useRef(alActualizar);
  useEffect(() => {
    refCallback.current = alActualizar;
  }, [alActualizar]);

  useEffect(() => {
    if (!activo || typeof document === 'undefined') return;

    let temporizador: ReturnType<typeof setInterval> | null = null;

    const detener = () => {
      if (temporizador !== null) {
        clearInterval(temporizador);
        temporizador = null;
      }
    };

    const iniciar = () => {
      detener();
      if (document.visibilityState !== 'visible') return;
      temporizador = setInterval(() => {
        if (document.visibilityState === 'visible') {
          refCallback.current();
        }
      }, intervaloMs);
    };

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        refCallback.current();
        iniciar();
      } else {
        detener();
      }
    };

    iniciar();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);

    return () => {
      detener();
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [activo, intervaloMs]);
}
