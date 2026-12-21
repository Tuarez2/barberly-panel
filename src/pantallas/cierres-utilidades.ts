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
const MILISEGUNDOS_BLOQUE = 15 * 60_000;

export interface BloqueoOriginal {
  iniciaEn: string;
  terminaEn: string;
  motivo: string | null;
}

const diaSiguiente = (fecha: string): string =>
  DateTime.fromISO(fecha, { zone: 'UTC' }).plus({ days: 1 }).toFormat('yyyy-MM-dd');

const aIsoUtc = (iso: string): string =>
  DateTime.fromISO(iso, { setZone: true }).toUTC().toISO({ suppressMilliseconds: true }) ?? iso;

// Próximo bloque de 15 min estrictamente posterior a `ahoraMs`, en la zona de la barbería (D-113).
export function proximoCuartoDeHora(
  ahoraMs: number,
  zona: string,
): { fecha: string; hora: string; iso: string } {
  const siguienteMs =
    Math.floor(ahoraMs / MILISEGUNDOS_BLOQUE) * MILISEGUNDOS_BLOQUE + MILISEGUNDOS_BLOQUE;
  const local = DateTime.fromMillis(siguienteMs, { zone: zona });
  const iso = local.toUTC().toISO({ suppressMilliseconds: true });
  if (!iso) throw new Error('No se pudo convertir el próximo cuarto de hora a UTC');
  return {
    fecha: local.toFormat('yyyy-MM-dd'),
    hora: local.toFormat('HH:mm'),
    iso,
  };
}

// Indica si el bloqueo original termina en medianoche local (00:00), cubriendo tanto días completos
// (00:00 a 00:00) como cierres que empiezan a una hora y terminan al final de ese día o de otro.
function terminaEnMedianocheLocal(
  bloqueo: Pick<BloqueoOriginal, 'iniciaEn' | 'terminaEn'>,
  zona: string,
): boolean {
  const fin = aFechaHoraLocal(bloqueo.terminaEn, zona);
  return fin.hora === '00:00' && Date.parse(bloqueo.terminaEn) > Date.parse(bloqueo.iniciaEn);
}

// Indica si en edición se conserva la hora de inicio original (distinta de 00:00) porque el
// propietario mantiene «Todo el día» y no cambió la fecha inicial (D-113, T10.141).
export function horaInicioConservada(
  valores: Pick<ValoresCierre, 'todoElDia' | 'desde'>,
  original: Pick<BloqueoOriginal, 'iniciaEn' | 'terminaEn'> | null | undefined,
  zona: string,
): string | null {
  if (!original || !valores.todoElDia) return null;
  if (!terminaEnMedianocheLocal(original, zona)) return null;
  const inicio = aFechaHoraLocal(original.iniciaEn, zona);
  if (inicio.hora === '00:00' || valores.desde !== inicio.fecha) return null;
  return inicio.hora;
}

// Valida y convierte. Día completo = medianoche local del primer día (o próximo cuarto de hora si
// empieza hoy, D-113) a medianoche local del día siguiente al último (D-42); por horas = la fecha
// con inicio y fin. En edición con `original`, conserva el inicio original si no se cambia `desde`.
export function resolverCierre(
  valores: ValoresCierre,
  zona: string,
  ahoraMs = DateTime.now().toMillis(),
  original?: Pick<BloqueoOriginal, 'iniciaEn' | 'terminaEn'> | null,
): { errores: ErroresCierre; rango: RangoCierre | null } {
  const errores: ErroresCierre = {};
  const hoy = DateTime.fromMillis(ahoraMs, { zone: zona }).toFormat('yyyy-MM-dd');
  const inicioOriginal = original ? aFechaHoraLocal(original.iniciaEn, zona) : null;
  const conservaInicioTodoElDia =
    Boolean(original) &&
    valores.todoElDia &&
    terminaEnMedianocheLocal(original!, zona) &&
    inicioOriginal !== null &&
    valores.desde === inicioOriginal.fecha;

  if (!FECHA.test(valores.desde)) errores.desde = t.errorFechaFalta;
  else if (
    valores.desde < hoy &&
    !conservaInicioTodoElDia &&
    !(
      !valores.todoElDia &&
      inicioOriginal !== null &&
      valores.desde === inicioOriginal.fecha &&
      valores.horaInicio === inicioOriginal.hora
    )
  ) {
    errores.desde = t.errorFechaPasada;
  }

  if (valores.motivo.trim().length > MAXIMO_MOTIVO_BLOQUEO) errores.motivo = t.errorMotivo;

  let rango: RangoCierre | null = null;
  if (valores.todoElDia) {
    if (!FECHA.test(valores.hasta)) errores.hasta = t.errorFechaFalta;
    else if (FECHA.test(valores.desde) && valores.hasta < valores.desde) {
      errores.hasta = t.errorHastaAntes;
    }
    if (!errores.desde && !errores.hasta) {
      const terminaEn = aIniciaEnUtc(diaSiguiente(valores.hasta), '00:00', zona);
      if (conservaInicioTodoElDia && original) {
        const iniciaEn = aIsoUtc(original.iniciaEn);
        const cambiaFin = Date.parse(terminaEn) !== Date.parse(original.terminaEn);
        if (Date.parse(terminaEn) <= Date.parse(iniciaEn)) errores.hasta = t.errorHastaAntes;
        else if (cambiaFin && Date.parse(terminaEn) <= ahoraMs) errores.hasta = t.errorFechaPasada;
        else rango = { iniciaEn, terminaEn };
      } else if (valores.desde === hoy) {
        const proximo = proximoCuartoDeHora(ahoraMs, zona);
        if (proximo.fecha !== hoy || Date.parse(proximo.iso) >= Date.parse(terminaEn)) {
          errores.desde = t.errorHoySinTiempo;
        } else {
          rango = { iniciaEn: proximo.iso, terminaEn };
        }
      } else {
        rango = {
          iniciaEn: aIniciaEnUtc(valores.desde, '00:00', zona),
          terminaEn,
        };
      }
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
      const fin = aIniciaEnUtc(valores.desde, valores.horaFin, zona);
      const mismoInicioOriginal =
        original !== undefined &&
        original !== null &&
        Date.parse(inicio) === Date.parse(original.iniciaEn);
      const mismoFinOriginal =
        original !== undefined &&
        original !== null &&
        Date.parse(fin) === Date.parse(original.terminaEn);
      if (!mismoInicioOriginal && Date.parse(inicio) <= ahoraMs) {
        errores.horaInicio = t.errorHoraPasada;
      } else if (!mismoFinOriginal && Date.parse(fin) <= ahoraMs) {
        errores.horaFin = t.errorHoraPasada;
      } else {
        rango = { iniciaEn: inicio, terminaEn: fin };
      }
    }
  }
  return { errores, rango: Object.keys(errores).length > 0 ? null : rango };
}

// D-80: edición de un cierre; el bloqueo llega en el estado de la navegación desde la lista.
export const rutaEditarCierre = (bloqueoId: string) =>
  `/horarios/cierres/${encodeURIComponent(bloqueoId)}/editar`;

// Inverso de resolverCierre: abre en modo «Todo el día» todo bloqueo que termina en medianoche
// local (días completos, varios días empezando a una hora, o mismo día hasta 24:00) para conservar
// la fecha final y el inicio original al editar (D-42, D-113, T10.141).
export function valoresDeBloqueo(bloqueo: BloqueoOriginal, zona: string): ValoresCierre {
  const inicio = aFechaHoraLocal(bloqueo.iniciaEn, zona);
  const fin = aFechaHoraLocal(bloqueo.terminaEn, zona);
  const todoElDia = terminaEnMedianocheLocal(bloqueo, zona);
  const ultimoDia = DateTime.fromISO(bloqueo.terminaEn, { setZone: true })
    .setZone(zona)
    .minus({ milliseconds: 1 })
    .toFormat('yyyy-MM-dd');
  return {
    todoElDia,
    desde: inicio.fecha,
    hasta: todoElDia ? ultimoDia : inicio.fecha,
    horaInicio: todoElDia ? (inicio.hora === '00:00' ? '' : inicio.hora) : inicio.hora,
    horaFin: todoElDia ? '' : fin.hora,
    motivo: bloqueo.motivo ?? '',
  };
}

const dia = (iso: string, zona: string) =>
  DateTime.fromISO(iso, { setZone: true }).setZone(zona).setLocale('es').toFormat('ccc d LLL');

const aMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

// "Vie 25 dic · Todo el día" | "Lun 28 dic – Dom 3 ene · Todo el día" |
// "Vie 4 dic · 12:00 a 24:00" | "Mié 23 dic 14:15 – Dom 27 dic" | "Jue 12 nov · 13:00 a 14:00".
export function etiquetaCierre(iniciaEn: string, terminaEn: string, zona: string): string {
  const inicio = aFechaHoraLocal(iniciaEn, zona);
  const fin = aFechaHoraLocal(terminaEn, zona);
  const completo = inicio.hora === '00:00' && fin.hora === '00:00';
  if (completo) {
    const ultimo = DateTime.fromISO(terminaEn, { setZone: true })
      .setZone(zona)
      .minus({ milliseconds: 1 })
      .toUTC()
      .toISO();
    const primerDia = aMayuscula(dia(iniciaEn, zona));
    const ultimoDia = aMayuscula(dia(ultimo ?? terminaEn, zona));
    const fechas = primerDia === ultimoDia ? primerDia : `${primerDia} – ${ultimoDia}`;
    return `${fechas} · ${t.todoElDia}`;
  }
  if (fin.hora === '00:00' && Date.parse(terminaEn) > Date.parse(iniciaEn)) {
    const ultimo = DateTime.fromISO(terminaEn, { setZone: true })
      .setZone(zona)
      .minus({ milliseconds: 1 });
    const fechaUltimo = ultimo.toFormat('yyyy-MM-dd');
    if (fechaUltimo === inicio.fecha) {
      return `${aMayuscula(dia(iniciaEn, zona))} · ${t.horas(inicio.hora, '24:00')}`;
    }
    const ultimoIso = ultimo.toUTC().toISO() ?? terminaEn;
    return `${aMayuscula(dia(iniciaEn, zona))} ${inicio.hora} – ${aMayuscula(dia(ultimoIso, zona))}`;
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

export interface CitasChoqueClasificadas {
  iniciadas: CitaChoque[];
  cancelables: CitaChoque[];
}

export function clasificarCitasChoque(
  citas: CitaChoque[],
  ahoraMs = DateTime.now().toMillis(),
): CitasChoqueClasificadas {
  const iniciadas: CitaChoque[] = [];
  const cancelables: CitaChoque[] = [];
  for (const cita of citas) {
    if (Date.parse(cita.iniciaEn) <= ahoraMs) iniciadas.push(cita);
    else cancelables.push(cita);
  }
  return { iniciadas, cancelables };
}

// Primer cuarto de hora >= fin de la última cita iniciada (RN-04: empezar justo al terminar no
// choca) y > ahoraMs (HORARIO_PASADO). Devuelve null si ya no queda tiempo antes de `terminaEn`.
export function inicioTrasCitasIniciadas(
  iniciadas: CitaChoque[],
  terminaEn: string,
  zona: string,
  ahoraMs = DateTime.now().toMillis(),
): { iso: string; hora: string; fecha: string } | null {
  const proximoMs =
    Math.floor(ahoraMs / MILISEGUNDOS_BLOQUE) * MILISEGUNDOS_BLOQUE + MILISEGUNDOS_BLOQUE;
  let inicioMs = proximoMs;
  for (const cita of iniciadas) {
    const finMs = Date.parse(cita.terminaEn);
    if (!Number.isFinite(finMs)) continue;
    const finCuartoMs = Math.ceil(finMs / MILISEGUNDOS_BLOQUE) * MILISEGUNDOS_BLOQUE;
    if (finCuartoMs > inicioMs) inicioMs = finCuartoMs;
  }
  const finRangoMs = Date.parse(terminaEn);
  if (!Number.isFinite(finRangoMs) || inicioMs >= finRangoMs) return null;
  const local = DateTime.fromMillis(inicioMs, { zone: zona });
  const iso = local.toUTC().toISO({ suppressMilliseconds: true });
  if (!iso) return null;
  return {
    iso,
    fecha: local.toFormat('yyyy-MM-dd'),
    hora: local.toFormat('HH:mm'),
  };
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
