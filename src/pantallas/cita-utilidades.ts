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
  cambiarServicio: boolean; // O6 (D-83): solo CONFIRMADA (antes de cerrar)
  cancelar: boolean;
  aviso: string | null;
}

export function accionesDe(
  estado: EstadoCita,
  iniciaEn: string,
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
    cambiarServicio: estado === 'CONFIRMADA',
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

export const hrefTelefono = (telefono: string): string => `tel:${telefono.replace(/[^+\d]/g, '')}`;
