// Utilidades de la Agenda (AGE-01 a AGE-05): estado en la URL, desplazamiento de fechas y horas en
// la zona horaria de la barbería (RN-38, D-41). Nada usa la zona del navegador.
import { DateTime } from 'luxon';

import { ESTADOS_CITA, type EstadoCita } from '@/api/contrato';
import { aFechaHoraLocal, rangoSemana } from '@/utilidades/zona-horaria';

export type VistaAgenda = 'DIA' | 'SEMANA' | 'LISTA';

const VISTAS: Record<string, VistaAgenda> = { dia: 'DIA', semana: 'SEMANA', lista: 'LISTA' };
const PARAMETRO_VISTA: Record<VistaAgenda, string> = {
  DIA: 'dia',
  SEMANA: 'semana',
  LISTA: 'lista',
};

export const MINUTOS_POR_ESPACIO = 15;
export const MINUTOS_DEL_DIA = 1440;

export interface ParametrosAgenda {
  vista: VistaAgenda;
  fecha: string;
  barberoId: string | null;
  estado: EstadoCita | null;
}

const esFecha = (valor: string | null): valor is string =>
  valor !== null && /^\d{4}-\d{2}-\d{2}$/.test(valor) && DateTime.fromISO(valor).isValid;

export function leerParametros(params: URLSearchParams, hoy: string): ParametrosAgenda {
  const estado = params.get('estado');
  const fecha = params.get('fecha');
  return {
    vista: VISTAS[params.get('vista') ?? ''] ?? 'DIA',
    fecha: esFecha(fecha) ? fecha : hoy,
    barberoId: params.get('barbero') || null,
    estado: (ESTADOS_CITA as readonly string[]).includes(estado ?? '')
      ? (estado as EstadoCita)
      : null,
  };
}

export function aParametros(valores: ParametrosAgenda): URLSearchParams {
  const params = new URLSearchParams();
  params.set('vista', PARAMETRO_VISTA[valores.vista]);
  if (valores.fecha) params.set('fecha', valores.fecha);
  if (valores.barberoId) params.set('barbero', valores.barberoId);
  if (valores.estado) params.set('estado', valores.estado);
  return params;
}

// Día: ±1 día; Semana: ±7 días; Lista: ±1 mes (la lista cubre el mes de la fecha).
export function moverFecha(fecha: string, vista: VistaAgenda, sentido: 1 | -1): string {
  const base = DateTime.fromISO(fecha, { zone: 'UTC' });
  const nueva =
    vista === 'DIA'
      ? base.plus({ days: sentido })
      : vista === 'SEMANA'
        ? base.plus({ weeks: sentido })
        : base.plus({ months: sentido });
  return nueva.toFormat('yyyy-MM-dd');
}

export function rangoLista(fecha: string): { desde: string; hasta: string } {
  const base = DateTime.fromISO(fecha, { zone: 'UTC' });
  return {
    desde: base.startOf('month').toFormat('yyyy-MM-dd'),
    hasta: base.endOf('month').toFormat('yyyy-MM-dd'),
  };
}

// Fechas de calendario puras (sin zona): el formato es solo de presentación.
export function etiquetaFecha(fecha: string, vista: VistaAgenda): string {
  if (!fecha) return '';
  const base = DateTime.fromISO(fecha, { zone: 'UTC' }).setLocale('es');
  if (!base.isValid) return '';
  if (vista === 'LISTA') return base.toFormat('LLLL yyyy');
  if (vista === 'DIA') return base.toFormat('ccc d LLL yyyy');
  const { desde, hasta } = rangoSemana(fecha, 'UTC');
  const a = DateTime.fromISO(desde, { zone: 'UTC' }).setLocale('es');
  const b = DateTime.fromISO(hasta, { zone: 'UTC' }).setLocale('es');
  return `${a.toFormat('d LLL')} – ${b.toFormat('d LLL yyyy')}`;
}

export const etiquetaDiaCorta = (fecha: string): string =>
  DateTime.fromISO(fecha, { zone: 'UTC' }).setLocale('es').toFormat('ccc d');

export const horaLocal = (iso: string, zona: string): string => aFechaHoraLocal(iso, zona).hora;

const aMinutos = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

// Minutos desde la medianoche local de `fecha`; fuera del día se recorta a 0 o 1440.
export function minutosEnDia(iso: string, fecha: string, zona: string): number {
  const local = aFechaHoraLocal(iso, zona);
  if (local.fecha < fecha) return 0;
  if (local.fecha > fecha) return MINUTOS_DEL_DIA;
  return aMinutos(local.hora);
}

export function textoMinutos(minutos: number): string {
  const m = Math.min(minutos, MINUTOS_DEL_DIA - 1);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function minutosAhora(zona: string): number {
  return aMinutos(DateTime.now().setZone(zona).toFormat('HH:mm'));
}
