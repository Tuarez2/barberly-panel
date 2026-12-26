// Estado de tokens del panel (D-12, AUT-04, D-149).
// El token de acceso dura 15 min y vive solo en memoria. El token de renovacion vive solo en la
// cookie HttpOnly gestionada por la API (nunca en localStorage). En localStorage solo se conserva
// `barberly.metodoAcceso` como indicio ligero de sesion (y metodo correo/google para /perfil) y
// `barberly.cierrePendiente` (sin datos personales) si un cierre de sesion no recibio 204.
import { canjearFirebase, cerrarSesion, renovar } from '@/api/autenticacion';
import { ErrorApi } from '@/api/cliente';
import type { DatosSesionPanel, EntradaCanjeFirebase } from '@/api/contrato';

import { estaInactiva, limpiarActividad } from './inactividad';

export const CLAVE_RENOVACION_HEREDADA = 'barberly.tokenRenovacion';
export const CLAVE_METODO_ACCESO = 'barberly.metodoAcceso';
export const CLAVE_CIERRE_PENDIENTE = 'barberly.cierrePendiente';
export const NOMBRE_BLOQUEO_SESION = 'barlis.sesion.panel';
// D-154 (T10.355): límites dentro del bloqueo entre pestañas para que un servidor colgado no bloquee al resto.
export const PLAZO_CIERRE_HTTP_MS = 5_000;
export const PLAZO_SESION_HTTP_MS = 15_000;

export type MetodoAcceso = 'correo' | 'google';

let tokenAcceso: string | null = null;
// Respaldo en memoria cuando localStorage no esta disponible (navegacion privada estricta).
let indicioEnMemoria = false;
let cierrePendienteMemoria = false;
let cierrePendienteSoloMemoria = false;
const oyentesCierrePendiente = new Set<(pendiente: boolean) => void>();
let colaBloqueoLocal: Promise<void> = Promise.resolve();

function notificarCierrePendiente(pendiente: boolean): void {
  for (const oyente of oyentesCierrePendiente) oyente(pendiente);
}

export function limpiarTokenRenovacionHeredado(): void {
  try {
    localStorage.removeItem(CLAVE_RENOVACION_HEREDADA);
  } catch {
    // Sin localStorage no hay clave heredada que limpiar.
  }
}

// D-149: elimina cualquier token heredado al cargar el panel y nunca vuelve a escribirlo.
limpiarTokenRenovacionHeredado();

export function extraerUsuarioIdDeRegistro(crudo: string | null): string | null {
  if (!crudo) return null;
  try {
    const datos = JSON.parse(crudo) as { usuarioId?: unknown };
    return typeof datos.usuarioId === 'string' && datos.usuarioId.length > 0
      ? datos.usuarioId
      : null;
  } catch {
    return null;
  }
}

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

function marcarCierrePendiente(): void {
  cierrePendienteMemoria = true;
  try {
    localStorage.setItem(CLAVE_CIERRE_PENDIENTE, '1');
    cierrePendienteSoloMemoria = false;
  } catch {
    cierrePendienteSoloMemoria = true;
  }
  notificarCierrePendiente(true);
}

function limpiarCierrePendiente(): void {
  cierrePendienteMemoria = false;
  cierrePendienteSoloMemoria = false;
  try {
    localStorage.removeItem(CLAVE_CIERRE_PENDIENTE);
  } catch {
    // Sin localStorage ya quedo limpio en memoria.
  }
  notificarCierrePendiente(false);
}

// Al recibir cierre-confirmado desde otra pestaña, nunca borra localStorage fuera del bloqueo:
// quien recibio HTTP 204 ya lo borro dentro del bloqueo. Solo relee el estado vigente (o limpia
// el respaldo en memoria si localStorage no estaba disponible) para no pisar un cierre nuevo.
function sincronizarCierreConfirmado(): void {
  if (cierrePendienteSoloMemoria) {
    cierrePendienteMemoria = false;
    notificarCierrePendiente(false);
    return;
  }
  notificarCierrePendiente(tieneCierrePendiente());
}

function tieneCierrePendiente(): boolean {
  if (cierrePendienteSoloMemoria) return cierrePendienteMemoria;
  try {
    const guardado = localStorage.getItem(CLAVE_CIERRE_PENDIENTE) === '1';
    cierrePendienteMemoria = guardado;
    return guardado;
  } catch {
    return cierrePendienteMemoria;
  }
}

function suscribirCierrePendiente(oyente: (pendiente: boolean) => void): () => void {
  oyentesCierrePendiente.add(oyente);
  return () => {
    oyentesCierrePendiente.delete(oyente);
  };
}

function conColaLocal<T>(tarea: () => Promise<T>): Promise<T> {
  const turno = colaBloqueoLocal.then(tarea, tarea);
  colaBloqueoLocal = turno.then(
    () => undefined,
    () => undefined,
  );
  return turno;
}

// D-149: un solo bloqueo entre pestañas para cerrar, canjear y renovar, evitando carreras
// donde un reintento atrasado de cierre revoque una sesion nueva.
async function conBloqueoSesion<T>(tarea: () => Promise<T>): Promise<T> {
  const locks =
    typeof navigator !== 'undefined'
      ? (
          navigator as Navigator & {
            locks?: { request: <R>(nombre: string, fn: () => Promise<R>) => Promise<R> };
          }
        ).locks
      : undefined;
  if (locks?.request) {
    let iniciada = false;
    try {
      return await locks.request(NOMBRE_BLOQUEO_SESION, () => {
        iniciada = true;
        return tarea();
      });
    } catch (error) {
      if (iniciada) throw error;
    }
  }
  return conColaLocal(tarea);
}

// D-154 (T10.355, ajuste 4): todo cierre HTTP tiene plazo (5 s por defecto) y aborta la petición
// antes de devolver false y soltar el bloqueo entre pestañas.
async function ejecutarCierreHttp(plazoMs = PLAZO_CIERRE_HTTP_MS): Promise<boolean> {
  const controlador = new AbortController();
  let vencido = false;
  let finalizado = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<boolean>((resolver) => {
      temporizador = setTimeout(() => {
        vencido = true;
        controlador.abort();
        resolver(false);
      }, plazoMs);
      cerrarSesion(controlador.signal).then(
        () => {
          finalizado = true;
          if (!vencido) resolver(true);
        },
        () => {
          finalizado = true;
          if (!vencido) resolver(false);
        },
      );
    });
  } finally {
    clearTimeout(temporizador);
    if (!finalizado && !controlador.signal.aborted) controlador.abort();
  }
}

// D-154 (T10.355, ajuste 4): ejecuta canje o renovación con plazo (15 s por defecto). Al vencer,
// aborta con AbortController ANTES de rechazar y liberar el bloqueo entre pestañas para que una
// respuesta tardía no escriba su cookie sobre otra sesión; trata el vencimiento como SIN_CONEXION.
async function ejecutarConPlazo<T>(
  plazoMs: number,
  tarea: (senal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controlador = new AbortController();
  let vencido = false;
  let finalizado = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<T>((resolver, rechazar) => {
      temporizador = setTimeout(() => {
        vencido = true;
        controlador.abort();
        rechazar(new ErrorApi('SIN_CONEXION', 0, 'Sin conexión'));
      }, plazoMs);
      tarea(controlador.signal).then(
        (resultado) => {
          finalizado = true;
          if (!vencido) resolver(resultado);
        },
        (error: unknown) => {
          finalizado = true;
          if (vencido) return;
          rechazar(error);
        },
      );
    });
  } finally {
    clearTimeout(temporizador);
    if (!finalizado && !controlador.signal.aborted) controlador.abort();
  }
}

export const almacenSesion = {
  tokenAcceso: (): string | null => tokenAcceso,
  tieneIndicioSesion: (): boolean => indicioEnMemoria || leerRegistroAcceso() !== null,
  usuarioGuardadoId: leerUsuarioGuardadoId,
  metodoAcceso: leerMetodoAcceso,
  tieneCierrePendiente,
  marcarCierrePendiente,
  limpiarCierrePendiente,
  sincronizarCierreConfirmado,
  suscribirCierrePendiente,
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
  // Descarta solo el estado en memoria de esta pestaña sin borrar claves de localStorage
  // escritas por otra persona en otra pestaña (D-149).
  descartarMemoria(): void {
    tokenAcceso = null;
    indicioEnMemoria = false;
  },
  limpiar(): void {
    tokenAcceso = null;
    indicioEnMemoria = false;
    limpiarTokenRenovacionHeredado();
    borrarMetodoAcceso();
    limpiarActividad();
  },
};

// D-149, D-154: marca cierrePendiente antes de llamar al servidor y solo lo borra al recibir HTTP 204.
// Devuelve true unicamente si esta llamada recibio HTTP 204.
export function cerrarSesionServidor(plazoMs = PLAZO_CIERRE_HTTP_MS): Promise<boolean> {
  almacenSesion.marcarCierrePendiente();
  return conBloqueoSesion(async () => {
    if (!almacenSesion.tieneCierrePendiente()) return false;
    const cerrado = await ejecutarCierreHttp(plazoMs);
    if (cerrado) almacenSesion.limpiarCierrePendiente();
    return cerrado;
  });
}

// D-149, D-154: reintenta un cierre pendiente (al abrir, volver a la pestaña o recuperar internet),
// uno a la vez entre pestañas. Devuelve true solo si esta llamada confirmo HTTP 204.
export function intentarCerrarPendiente(plazoMs = PLAZO_CIERRE_HTTP_MS): Promise<boolean> {
  if (!almacenSesion.tieneCierrePendiente()) return Promise.resolve(false);
  return conBloqueoSesion(async () => {
    if (!almacenSesion.tieneCierrePendiente()) return false;
    const cerrado = await ejecutarCierreHttp(plazoMs);
    if (cerrado) almacenSesion.limpiarCierrePendiente();
    return cerrado;
  });
}

// D-149, D-154: al entrar de nuevo, intenta primero el cierre pendiente (plazo 5 s) y luego canjea
// el idToken (plazo 15 s) bajo el mismo bloqueo entre pestañas. Si el canje responde bien, limpia
// cierrePendiente antes de soltar el bloqueo para que un reintento atrasado nunca cierre la sesion nueva.
export function canjearPanelSeguro(
  entrada: EntradaCanjeFirebase,
  plazos?: { plazoCierreMs?: number; plazoCanjeMs?: number },
): Promise<DatosSesionPanel> {
  const plazoCierreMs = plazos?.plazoCierreMs ?? PLAZO_CIERRE_HTTP_MS;
  const plazoCanjeMs = plazos?.plazoCanjeMs ?? PLAZO_SESION_HTTP_MS;
  return conBloqueoSesion(async () => {
    if (almacenSesion.tieneCierrePendiente()) {
      const cerrado = await ejecutarCierreHttp(plazoCierreMs);
      if (cerrado) almacenSesion.limpiarCierrePendiente();
    }
    const datos = await ejecutarConPlazo(plazoCanjeMs, (senal) => canjearFirebase(entrada, senal));
    if (almacenSesion.tieneCierrePendiente()) {
      almacenSesion.limpiarCierrePendiente();
    }
    return datos;
  });
}

// AUT-04, D-02, D-17, D-149, D-154: true si obtuvo un token de acceso nuevo; false si hay cierre
// pendiente (primero intenta cerrar con plazo 5 s y nunca renueva), si no habia indicio, si la
// sesion supero las 12 h de inactividad o si la API la rechazo (AUTENTICACION_REQUERIDA). Ante un
// error de red, plazo vencido (15 s) o 500 rechaza sin borrar nada (D-12).
export function renovarTokens(plazos?: {
  plazoCierreMs?: number;
  plazoRenovarMs?: number;
}): Promise<boolean> {
  const plazoCierreMs = plazos?.plazoCierreMs ?? PLAZO_CIERRE_HTTP_MS;
  const plazoRenovarMs = plazos?.plazoRenovarMs ?? PLAZO_SESION_HTTP_MS;
  if (almacenSesion.tieneCierrePendiente()) {
    return conBloqueoSesion(async () => {
      if (almacenSesion.tieneCierrePendiente()) {
        const cerrado = await ejecutarCierreHttp(plazoCierreMs);
        if (cerrado) almacenSesion.limpiarCierrePendiente();
        almacenSesion.limpiar();
      }
      return false;
    });
  }
  if (!almacenSesion.tieneIndicioSesion()) return Promise.resolve(false);
  return conBloqueoSesion(async () => {
    if (almacenSesion.tieneCierrePendiente()) {
      const cerrado = await ejecutarCierreHttp(plazoCierreMs);
      if (cerrado) almacenSesion.limpiarCierrePendiente();
      almacenSesion.limpiar();
      return false;
    }
    if (!almacenSesion.tieneIndicioSesion()) return false;
    // Ajuste 5 (D-149): comprobar inactividad antes de cada renovacion.
    if (estaInactiva()) {
      almacenSesion.marcarCierrePendiente();
      almacenSesion.limpiar();
      const cerrado = await ejecutarCierreHttp(plazoCierreMs);
      if (cerrado) almacenSesion.limpiarCierrePendiente();
      return false;
    }
    try {
      const { tokenAcceso: nuevo } = await ejecutarConPlazo(plazoRenovarMs, (senal) =>
        renovar(senal),
      );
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
