// Utilidades puras de la bandeja de notificaciones del panel (E4D.I, O3, D-84, RN-38):
// - Enlace de destino por cada tipo de aviso del propietario.
// - Agrupacion (Hoy, Esta semana, Anteriores) y formato horario siempre en zonaHoraria de la barberia.
import { DateTime } from 'luxon';

import type { NotificacionUsuario } from '@/api/contrato';

const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export type GrupoNotificacion = 'HOY' | 'SEMANA' | 'ANTERIORES';

export interface SeccionNotificaciones {
  clave: GrupoNotificacion;
  elementos: NotificacionUsuario[];
}

function esUuid(valor: unknown): valor is string {
  return typeof valor === 'string' && FORMATO_UUID.test(valor);
}

// O3, D-84: cada tipo de aviso del propietario abre su pantalla relacionada en el panel.
export function destinoNotificacionPanel(notificacion: NotificacionUsuario): string | null {
  const { tipo, datos } = notificacion;
  if (tipo === 'BLOQUEO_POR_APROBAR' || tipo === 'BLOQUEO_CREADO') {
    return '/horarios/cierres';
  }
  if (tipo === 'CITA_CANCELADA' || tipo === 'CITA_SERVICIO_CAMBIADO') {
    const citaId = datos.citaId;
    return esUuid(citaId) ? `/agenda/citas/${encodeURIComponent(citaId)}` : '/agenda';
  }
  if (tipo === 'NUEVA_RESENA' || tipo === 'RESENA_REPORTADA') {
    return '/resenas';
  }
  if (tipo === 'CITAS_SIN_CERRAR') {
    const fecha = datos.fecha;
    if (typeof fecha === 'string' && FORMATO_FECHA.test(fecha)) {
      return `/agenda?vista=lista&fecha=${encodeURIComponent(fecha)}&estado=CONFIRMADA`;
    }
    return '/agenda?vista=lista&estado=CONFIRMADA';
  }
  if (tipo === 'BARBERIA_PAUSADA' || tipo === 'BARBERIA_REABIERTA') {
    return '/barberia';
  }
  if (tipo === 'BARBERIA_CERRADA') {
    return null;
  }
  if (tipo === 'TRANSFERENCIA_PROPIEDAD') {
    return '/barberia/propiedad';
  }
  if (tipo === 'SUSCRIPCION') return datos.destino === '/reglas' ? '/reglas' : '/suscripcion';
  if (tipo === 'DEVOLUCION_ANTICIPO') return '/devoluciones';
  if (tipo === 'RESUMEN_SEMANAL') {
    return '/estadisticas';
  }
  return null;
}

export function etiquetaContadorNotificaciones(cantidad: number): string {
  return cantidad > 99 ? '99+' : String(cantidad);
}

// Agrupa por Hoy, Esta semana (ultimos 7 dias) y Anteriores en la zona horaria de la barberia.
export function agruparNotificacionesPanel(
  notificaciones: NotificacionUsuario[],
  zonaHoraria: string,
  referencia: DateTime = DateTime.now(),
): SeccionNotificaciones[] {
  const ahoraLocal = referencia.setZone(zonaHoraria);
  const inicioHoy = ahoraLocal.startOf('day');
  const inicioSemana = inicioHoy.minus({ days: 6 });

  const hoy: NotificacionUsuario[] = [];
  const semana: NotificacionUsuario[] = [];
  const anteriores: NotificacionUsuario[] = [];

  for (const item of notificaciones) {
    const fecha = DateTime.fromISO(item.creadoEn, { setZone: true }).setZone(zonaHoraria);
    if (!fecha.isValid) {
      anteriores.push(item);
    } else if (fecha >= inicioHoy) {
      hoy.push(item);
    } else if (fecha >= inicioSemana) {
      semana.push(item);
    } else {
      anteriores.push(item);
    }
  }

  const secciones: SeccionNotificaciones[] = [];
  if (hoy.length > 0) secciones.push({ clave: 'HOY', elementos: hoy });
  if (semana.length > 0) secciones.push({ clave: 'SEMANA', elementos: semana });
  if (anteriores.length > 0) secciones.push({ clave: 'ANTERIORES', elementos: anteriores });
  return secciones;
}

export function formatearHoraNotificacionPanel(
  creadoEn: string,
  zonaHoraria: string,
  referencia: DateTime = DateTime.now(),
): string {
  const fecha = DateTime.fromISO(creadoEn, { setZone: true }).setZone(zonaHoraria);
  if (!fecha.isValid) return '';
  const inicioHoy = referencia.setZone(zonaHoraria).startOf('day');
  if (fecha >= inicioHoy) return fecha.toFormat('HH:mm');
  return `${DIAS[fecha.weekday - 1]} ${fecha.day} ${MESES[fecha.month - 1]} · ${fecha.toFormat('HH:mm')}`;
}
