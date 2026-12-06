// Días de la semana y resumen de un día de horario (ADM-05, RN-10, D-31). La grilla y su
// validación viven en horarios-grilla.ts; la API valida de nuevo.
import type { DiaHorario } from '@/api/contrato';
import { textos } from '@/textos';

// diaSemana 0 es domingo; la semana se muestra de lunes a domingo.
export const DIAS = [
  { numero: 1, slug: 'lunes', nombre: 'Lunes' },
  { numero: 2, slug: 'martes', nombre: 'Martes' },
  { numero: 3, slug: 'miercoles', nombre: 'Miércoles' },
  { numero: 4, slug: 'jueves', nombre: 'Jueves' },
  { numero: 5, slug: 'viernes', nombre: 'Viernes' },
  { numero: 6, slug: 'sabado', nombre: 'Sábado' },
  { numero: 0, slug: 'domingo', nombre: 'Domingo' },
] as const;

export type Dia = (typeof DIAS)[number];

// "09:00 – 18:00 · Pausa 13:00 – 14:00" o "Cerrado".
export function resumenDia(
  fila: Pick<DiaHorario, 'horaApertura' | 'horaCierre' | 'inicioPausa' | 'finPausa'> | undefined,
): string {
  if (!fila) return textos.horarios.cerrado;
  const rango = textos.horarios.rango(fila.horaApertura, fila.horaCierre);
  if (!fila.inicioPausa || !fila.finPausa) return rango;
  return `${rango} · ${textos.horarios.pausa(fila.inicioPausa, fila.finPausa)}`;
}
