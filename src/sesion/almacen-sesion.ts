// Estado de tokens del panel (D-12, AUT-04, D-149).
// El token de acceso dura 15 min y vive solo en memoria. El token de renovacion vive solo en la
// cookie HttpOnly gestionada por la API (nunca en localStorage). En localStorage solo se conserva
// `barberly.metodoAcceso` como indicio ligero de sesion (y metodo correo/google para /perfil).
import { cerrarSesion, renovar } from '@/api/autenticacion';
import { ErrorApi } from '@/api/cliente';

import { estaInactiva, limpiarActividad } from './inactividad';

export const CLAVE_RENOVACION_HEREDADA = 'barberly.tokenRenovacion';
export const CLAVE_METODO_ACCESO = 'barberly.metodoAcceso';
const NOMBRE_BLOQUEO_RENOVACION = 'barlis.renovacion.panel';

export type MetodoAcceso = 'correo' | 'google';

let tokenAcceso: string | null = null;
// Respaldo en memoria cuando localStorage no esta disponible (navegacion privada estricta).
let indicioEnMemoria = false;

export function limpiarTokenRenovacionHeredado(): void {
  try {
    localStorage.removeItem(CLAVE_RENOVACION_HEREDADA);
  } catch {
    // Sin localStorage no hay clave heredada que limpiar.
  }
}

// D-149: elimina cualquier token heredado al cargar el panel y nunca vuelve a escribirlo.
limpiarTokenRenovacionHeredado();

function leerRegistroAcceso(): { usuarioId: string | null; metodo: MetodoAcceso | null } | null {
  try {
    const crudo = localStorage.getItem(CLAVE_METODO_ACCESO);
    if (!crudo) return null;
    const datos = JSON.parse(crudo) as { usuarioId?: unknown; metodo?: unknown };
    const usuarioId =
      typeof datos.usuarioId === 'string' && datos.usuarioId.length > 0 ? datos.usuarioId : null;
    const metodo: MetodoAcceso | null =
      datos.metodo === 'correo' || datos.metodo === 'google' ? datos.metodo : null;
    return { usuarioId, metodo };
  } catch {
    return null;
  }
}

function leerUsuarioGuardadoId(): string | null {
  return leerRegistroAcceso()?.usuarioId ?? null;
}

function leerMetodoAcceso(usuarioId: string): MetodoAcceso | null {
  const registro = leerRegistroAcceso();
  if (!registro || registro.usuarioId !== usuarioId) return null;
  return registro.metodo;
}

function borrarMetodoAcceso(): void {
  try {
    localStorage.removeItem(CLAVE_METODO_ACCESO);
  } catch {
    // Nada que borrar.
  }
}

// D-149: una renovacion a la vez entre pestañas usando Web Locks si existe.
async function conBloqueoRenovacion<T>(tarea: () => Promise<T>): Promise<T> {
  const locks =
    typeof navigator !== 'undefined'
      ? (
          navigator as Navigator & {
            locks?: { request: <R>(nombre: string, fn: () => Promise<R>) => Promise<R> };
          }
        ).locks
      : undefined;
  if (locks?.request) {
    return locks.request(NOMBRE_BLOQUEO_RENOVACION, tarea);
  }
  return tarea();
}

export const almacenSesion = {
  tokenAcceso: (): string | null => tokenAcceso,
  tieneIndicioSesion: (): boolean => indicioEnMemoria || leerRegistroAcceso() !== null,
  usuarioGuardadoId: leerUsuarioGuardadoId,
  metodoAcceso: leerMetodoAcceso,
  guardarTokenAcceso(nuevoToken: string): void {
    tokenAcceso = nuevoToken;
    indicioEnMemoria = true;
    limpiarTokenRenovacionHeredado();
  },
  guardarIndicioSesion(usuarioId: string | null, metodo: MetodoAcceso | null): void {
    indicioEnMemoria = true;
    limpiarTokenRenovacionHeredado();
    try {
      localStorage.setItem(CLAVE_METODO_ACCESO, JSON.stringify({ usuarioId, metodo }));
    } catch {
      // Sin localStorage la sesion dura lo que la pestaña.
    }
  },
  guardarMetodoAcceso(usuarioId: string, metodo: MetodoAcceso): void {
    this.guardarIndicioSesion(usuarioId, metodo);
  },
  limpiarMetodoAcceso: borrarMetodoAcceso,
  limpiar(): void {
    tokenAcceso = null;
    indicioEnMemoria = false;
    limpiarTokenRenovacionHeredado();
    borrarMetodoAcceso();
    limpiarActividad();
  },
};

// AUT-04, D-02, D-17, D-149: true si obtuvo un token de acceso nuevo; false si no habia indicio,
// si la sesion supero las 12 h de inactividad o si la API la rechazo (AUTENTICACION_REQUERIDA),
// limpiando entonces el estado local. Ante un error de red o 500 rechaza sin borrar nada (D-12).
export function renovarTokens(): Promise<boolean> {
  if (!almacenSesion.tieneIndicioSesion()) return Promise.resolve(false);
  return conBloqueoRenovacion(async () => {
    if (!almacenSesion.tieneIndicioSesion()) return false;
    // Ajuste 5 (D-149): comprobar inactividad antes de cada renovacion.
    if (estaInactiva()) {
      void cerrarSesion().catch(() => undefined);
      almacenSesion.limpiar();
      return false;
    }
    try {
      const { tokenAcceso: nuevo } = await renovar();
      almacenSesion.guardarTokenAcceso(nuevo);
      return true;
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'AUTENTICACION_REQUERIDA') {
        almacenSesion.limpiar();
        return false;
      }
      throw error;
    }
  });
}
