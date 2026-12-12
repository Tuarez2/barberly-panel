// Lógica pura de Feriados y cierres (ADM-07, AGE-08, AGE-09, RN-10, RN-26, D-42): validación local,
// conversión a UTC con la zona de la barbería y textos de fecha. La API decide siempre.
import { DateTime } from 'luxon';

import { ErrorApi } from '@/api/cliente';
import { MAXIMO_MOTIVO_BLOQUEO } from '@/api/contrato';
import { textos } from '@/textos';
import { aFechaHoraLocal, aIniciaEnUtc } from '@/utilidades/zona-horaria';

const t = textos.cierres;

export interface ValoresCierre {
  todoElDia: boolean;
  desde: string; // AAAA-MM-DD (en "por horas" es la única fecha)
  hasta: string; // AAAA-MM-DD, solo con todoElDia
  horaInicio: string; // HH:mm
  horaFin: string; // HH:mm
  motivo: string;
}

export type ErroresCierre = Partial<
  Record<'desde' | 'hasta' | 'horaInicio' | 'horaFin' | 'motivo', string>
>;

export interface RangoCierre {
  iniciaEn: string;
  terminaEn: string;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

const diaSiguiente = (fecha: string): string =>
  DateTime.fromISO(fecha, { zone: 'UTC' }).plus({ days: 1 }).toFormat('yyyy-MM-dd');

// Valida y convierte. Día completo = medianoche local del primer día a medianoche local del día
// siguiente al último (D-42); por horas = la fecha con inicio y fin. `ahoraMs` se fija en pruebas.
export function resolverCierre(
  valores: ValoresCierre,
  zona: string,
  ahoraMs = DateTime.now().toMillis(),
): { errores: ErroresCierre; rango: RangoCierre | null } {
  const errores: ErroresCierre = {};
  const hoy = DateTime.fromMillis(ahoraMs, { zone: zona }).toFormat('yyyy-MM-dd');

  if (!FECHA.test(valores.desde)) errores.desde = t.errorFechaFalta;
  else if (valores.desde < hoy) errores.desde = t.errorFechaPasada;

  if (valores.motivo.trim().length > MAXIMO_MOTIVO_BLOQUEO) errores.motivo = t.errorMotivo;

  let rango: RangoCierre | null = null;
  if (valores.todoElDia) {
    if (!FECHA.test(valores.hasta)) errores.hasta = t.errorFechaFalta;
    else if (FECHA.test(valores.desde) && valores.hasta < valores.desde) {
      errores.hasta = t.errorHastaAntes;
    }
    if (!errores.desde && !errores.hasta) {
      rango = {
        iniciaEn: aIniciaEnUtc(valores.desde, '00:00', zona),
        terminaEn: aIniciaEnUtc(diaSiguiente(valores.hasta), '00:00', zona),
      };
    }
  } else {
    if (!HORA.test(valores.horaInicio)) errores.horaInicio = t.errorHoraFalta;
    else if (Number(valores.horaInicio.slice(3)) % 15 !== 0) errores.horaInicio = t.errorHoraBloque;
    if (!HORA.test(valores.horaFin)) errores.horaFin = t.errorHoraFalta;
    else if (Number(valores.horaFin.slice(3)) % 15 !== 0) errores.horaFin = t.errorHoraBloque;
    if (!errores.horaInicio && !errores.horaFin && valores.horaFin <= valores.horaInicio) {
      errores.horaFin = t.errorFinAntes;
    }
    if (!errores.desde && !errores.horaInicio && !errores.horaFin) {
      const inicio = aIniciaEnUtc(valores.desde, valores.horaInicio, zona);
      if (Date.parse(inicio) <= ahoraMs) errores.horaInicio = t.errorHoraPasada;
      else
        rango = { iniciaEn: inicio, terminaEn: aIniciaEnUtc(valores.desde, valores.horaFin, zona) };
    }
  }
  return { errores, rango: Object.keys(errores).length > 0 ? null : rango };
}

// D-80: edición de un cierre; el bloqueo llega en el estado de la navegación desde la lista.
export const rutaEditarCierre = (bloqueoId: string) =>
  `/horarios/cierres/${encodeURIComponent(bloqueoId)}/editar`;

// Inverso de resolverCierre: día completo si ambos extremos son medianoche local (D-42).
export function valoresDeBloqueo(
  bloqueo: { iniciaEn: string; terminaEn: string; motivo: string | null },
  zona: string,
): ValoresCierre {
  const inicio = aFechaHoraLocal(bloqueo.iniciaEn, zona);
  const fin = aFechaHoraLocal(bloqueo.terminaEn, zona);
  const todoElDia = inicio.hora === '00:00' && fin.hora === '00:00';
  const ultimoDia = DateTime.fromISO(bloqueo.terminaEn, { setZone: true })
    .setZone(zona)
    .minus({ days: 1 })
    .toFormat('yyyy-MM-dd');
  return {
    todoElDia,
    desde: inicio.fecha,
    hasta: todoElDia ? ultimoDia : inicio.fecha,
    horaInicio: todoElDia ? '' : inicio.hora,
    horaFin: todoElDia ? '' : fin.hora,
    motivo: bloqueo.motivo ?? '',
  };
}

const dia = (iso: string, zona: string) =>
  DateTime.fromISO(iso, { setZone: true }).setZone(zona).setLocale('es').toFormat('ccc d LLL');

const aMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

// "Vie 25 dic · Todo el día" | "Jue 12 nov · 13:00 a 14:00" | con rangos de varios días.
export function etiquetaCierre(iniciaEn: string, terminaEn: string, zona: string): string {
  const inicio = aFechaHoraLocal(iniciaEn, zona);
  const fin = aFechaHoraLocal(terminaEn, zona);
  const completo = inicio.hora === '00:00' && fin.hora === '00:00';
  if (completo) {
    const ultimo = DateTime.fromISO(terminaEn, { setZone: true })
      .setZone(zona)
      .minus({ minutes: 1 })
      .toUTC()
      .toISO();
    const primerDia = aMayuscula(dia(iniciaEn, zona));
    const ultimoDia = aMayuscula(dia(ultimo ?? terminaEn, zona));
    const fechas = primerDia === ultimoDia ? primerDia : `${primerDia} – ${ultimoDia}`;
    return `${fechas} · ${t.todoElDia}`;
  }
  if (inicio.fecha === fin.fecha) {
    return `${aMayuscula(dia(iniciaEn, zona))} · ${t.horas(inicio.hora, fin.hora)}`;
  }
  return `${aMayuscula(dia(iniciaEn, zona))} ${inicio.hora} – ${aMayuscula(dia(terminaEn, zona))} ${fin.hora}`;
}

export const fechaHoraCita = (iso: string, zona: string): string =>
  `${aMayuscula(dia(iso, zona))} · ${aFechaHoraLocal(iso, zona).hora}`;

export function textoErrorCierre(error: unknown, tabla: Record<string, string>): string {
  const codigo = error instanceof ErrorApi ? error.codigo : null;
  return (codigo && tabla[codigo]) || tabla.DEFECTO!;
}

export interface CitaChoque {
  id: string;
  iniciaEn: string;
  terminaEn: string;
}

// HORARIO_OCUPADO trae las citas en `detalles` (D-42); si no vienen como se espera, no hay lista.
export function citasDeChoque(error: unknown): CitaChoque[] | null {
  if (!(error instanceof ErrorApi) || error.codigo !== 'HORARIO_OCUPADO') return null;
  if (!Array.isArray(error.detalles)) return null;
  const citas = error.detalles.filter(
    (cita): cita is CitaChoque =>
      typeof cita === 'object' &&
      cita !== null &&
      typeof (cita as CitaChoque).id === 'string' &&
      typeof (cita as CitaChoque).iniciaEn === 'string' &&
      typeof (cita as CitaChoque).terminaEn === 'string',
  );
  return citas.length > 0 ? citas : null;
}
