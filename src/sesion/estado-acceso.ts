// Estado interno del router al volver a /iniciar-sesion tras perder la sesion (D-147, T10.330).
// Nunca se lee de parametros de la URL: solo vive en `location.state`.
import type { Location } from 'react-router';

export interface EstadoAcceso {
  sesionCerrada: true;
  desde?: string;
  usuarioId: string | null;
}

const RUTAS_SIN_REGRESO = new Set([
  '/',
  '/iniciar-sesion',
  '/registro',
  '/recuperar-clave',
  '/verificar-correo',
  '/completar-perfil',
  '/aceptar-terminos',
  '/sin-acceso',
  '/elegir-barberia',
]);

export function esDestinoInternoValido(destino: unknown): destino is string {
  if (typeof destino !== 'string') return false;
  if (!destino.startsWith('/') || destino.startsWith('//')) return false;
  if (/[\p{Cc}\\]/u.test(destino)) return false;
  const rutaBruta = destino.split(/[?#]/, 1)[0] ?? '';
  const ruta = rutaBruta.toLowerCase().replace(/\/+$/, '') || '/';
  if (RUTAS_SIN_REGRESO.has(ruta)) return false;
  return true;
}

export function crearEstadoSesionCerrada(
  ubicacion: Pick<Location, 'pathname' | 'search' | 'hash'>,
  usuarioId: string | null,
): EstadoAcceso {
  const ruta = `${ubicacion.pathname}${ubicacion.search}${ubicacion.hash}`;
  const desde = usuarioId && esDestinoInternoValido(ruta) ? ruta : undefined;
  return {
    sesionCerrada: true,
    ...(desde ? { desde } : {}),
    usuarioId,
  };
}

export function leerEstadoAcceso(estado: unknown): EstadoAcceso | null {
  if (!estado || typeof estado !== 'object') return null;
  const datos = estado as Record<string, unknown>;
  if (datos.sesionCerrada !== true) return null;
  const usuarioId =
    typeof datos.usuarioId === 'string' && datos.usuarioId.length > 0 ? datos.usuarioId : null;
  const desde = usuarioId && esDestinoInternoValido(datos.desde) ? datos.desde : undefined;
  return {
    sesionCerrada: true,
    ...(desde ? { desde } : {}),
    usuarioId,
  };
}
