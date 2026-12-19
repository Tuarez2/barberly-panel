// Reglas de las acciones y textos de la cita (agenda.md, RN-16, RN-19, RN-PNL-B). La API decide;
// aquí solo se ocultan las acciones que ella rechazaría y se explica por qué.
import { DateTime } from 'luxon';

import { ErrorApi } from '@/api/cliente';
import type { CitaPersonal, DetalleCita, EstadoCita } from '@/api/contrato';
import { textos } from '@/textos';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { etiquetaFecha } from './agenda-utilidades';

const t = textos.cita;

export const esCitaPersonal = (cita: DetalleCita): cita is CitaPersonal => 'cliente' in cita;

export interface AccionesCita {
  cerrar: boolean; // Completar y Ausente
  reasignar: boolean;
  cambiarServicio: boolean; // O6 (D-83, D-105): solo CONFIRMADA y mientras ahora < terminaEn
  cancelar: boolean;
  aviso: string | null;
}

export function accionesDe(
  estado: EstadoCita,
  iniciaEn: string,
  terminaEn: string,
  zona: string,
  ahoraMs = DateTime.now().toMillis(),
): AccionesCita {
  const activa = estado === 'PENDIENTE' || estado === 'CONFIRMADA';
  const futura = Date.parse(iniciaEn) > ahoraMs;
  let aviso: string | null = null;
  if (estado === 'CONFIRMADA' && futura) aviso = t.desde(aFechaHoraLocal(iniciaEn, zona).hora);
  if (estado === 'PENDIENTE' && !futura) aviso = t.pendienteIniciada;
  return {
    cerrar: estado === 'CONFIRMADA' && !futura,
    reasignar: activa && futura,
    cambiarServicio: estado === 'CONFIRMADA' && Date.parse(terminaEn) > ahoraMs,
    cancelar: activa && futura,
    aviso,
  };
}

export function horarioDe(cita: DetalleCita, zona: string) {
  const inicio = aFechaHoraLocal(cita.iniciaEn, zona);
  const fin = aFechaHoraLocal(cita.terminaEn, zona);
  return {
    fecha: inicio.fecha,
    texto: `${etiquetaFecha(inicio.fecha, 'DIA')} · ${inicio.hora} a ${fin.hora}`,
  };
}

export const codigoError = (error: unknown): string | null =>
  error instanceof ErrorApi ? error.codigo : null;

export function textoError(error: unknown): string {
  const codigo = codigoError(error);
  return (codigo && t.errores[codigo]) || t.errores.DEFECTO!;
}

// RN-CS-A (D-105): desde terminaEn la API rechaza el cambio de servicio con TRANSICION_INVALIDA. Si la
// cita ya terminó, se explica eso; si no, el motivo es otro (cambió de estado) y vale el texto general.
export function textoErrorCambioServicio(
  error: unknown,
  terminaEn: string,
  ahoraMs = DateTime.now().toMillis(),
): string {
  if (codigoError(error) === 'TRANSICION_INVALIDA' && Date.parse(terminaEn) <= ahoraMs) {
    return t.citaTerminada;
  }
  return textoError(error);
}

export const hrefTelefono = (telefono: string): string => `tel:${telefono.replace(/[^+\d]/g, '')}`;
