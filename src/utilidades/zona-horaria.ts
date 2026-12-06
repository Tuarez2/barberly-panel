// Fechas en la zona horaria de la barberia (RN-38, D-41): el panel nunca usa la zona del navegador.
// Los instantes viajan en UTC (ISO 8601); las fechas locales son AAAA-MM-DD.
import { DateTime } from 'luxon';

const FORMATO_FECHA = 'yyyy-MM-dd';

function enZona(instante: DateTime, zona: string): DateTime {
  const local = instante.setZone(zona);
  if (!local.isValid) throw new Error(`Zona horaria no válida: ${zona}`);
  return local;
}

export interface FechaHoraLocal {
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:mm
}

// Instante UTC (ISO) a la fecha y hora locales de la barberia.
export function aFechaHoraLocal(instanteUtc: string, zona: string): FechaHoraLocal {
  const instante = DateTime.fromISO(instanteUtc, { setZone: true });
  if (!instante.isValid) throw new Error(`Instante no válido: ${instanteUtc}`);
  const local = enZona(instante, zona);
  return { fecha: local.toFormat(FORMATO_FECHA), hora: local.toFormat('HH:mm') };
}

// "Hoy" de la barberia (AAAA-MM-DD), segun el reloj actual (Settings.now, fijable en pruebas).
export function hoyEnBarberia(zona: string): string {
  return enZona(DateTime.now(), zona).toFormat(FORMATO_FECHA);
}

// Fecha y hora locales de la barberia a iniciaEn en UTC (ISO 8601 con Z).
export function aIniciaEnUtc(fecha: string, hora: string, zona: string): string {
  const local = DateTime.fromISO(`${fecha}T${hora}`, { zone: zona });
  if (!local.isValid) throw new Error(`Fecha u hora no válida: ${fecha} ${hora} (${zona})`);
  const utc = local.toUTC().toISO({ suppressMilliseconds: true });
  if (utc === null) throw new Error('No se pudo convertir a UTC');
  return utc;
}

export interface RangoSemana {
  desde: string; // lunes
  hasta: string; // domingo
}

// Semana (lunes a domingo) que contiene la fecha local dada.
export function rangoSemana(fecha: string, zona: string): RangoSemana {
  const dia = DateTime.fromISO(fecha, { zone: zona });
  if (!dia.isValid) throw new Error(`Fecha no válida: ${fecha}`);
  return {
    desde: dia.startOf('week').toFormat(FORMATO_FECHA),
    hasta: dia.endOf('week').toFormat(FORMATO_FECHA),
  };
}
