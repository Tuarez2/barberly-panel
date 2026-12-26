// Estado local y canal entre pestañas para verificación de correo y alta desde /registro (D-151).
// - La marca de 10 min de reenvío se guarda asociada al uid (nunca al correo) y solo si el envío
//   salió bien.
// - La marca "viene de /registro" vive solo en esta pestaña (sessionStorage con respaldo en memoria),
//   no guarda datos personales y se borra al usarla, al iniciar sesión desde /iniciar-sesion o al salir.
// - Por BroadcastChannel solo viajan valores fijos, nunca token, código, correo ni una ruta libre.

export const CANAL_VERIFICACION_CORREO = 'barlis.verificacion-correo';
export const INTERVALO_REENVIO_VERIFICACION_MS = 10 * 60 * 1_000;
export const ESPERA_REENVIO_SEGUNDOS = 60;
export const ESPERA_RESPUESTA_PESTANA_MS = 1_500;

const CLAVE_ENVIO_VERIFICACION = 'barlis.verificacionEnvio';
const CLAVE_ORIGEN_REGISTRO = 'barlis.origenRegistro';
const CLAVE_DESTINO_TRANSFERENCIAS = 'barlis.destinoTransferencias';
const PREFIJO_TRANSFERENCIA_ACEPTADA = 'barlis.transferenciaAceptada.';

export type OrigenVerificacion = 'registro' | 'acceso';

export type MensajeVerificacionCorreo =
  { tipo: 'correo_verificado' } | { tipo: 'sesion_lista'; origen: OrigenVerificacion };

const enviosMemoria = new Map<string, number>();
let origenRegistroMemoria = false;
let destinoTransferenciasMemoria = false;
const avisosTransferenciaAceptadaMemoria = new Map<string, string>();

function leerMapaEnvios(ahora: number): Record<string, number> {
  const resultado: Record<string, number> = {};
  try {
    const crudo = localStorage.getItem(CLAVE_ENVIO_VERIFICACION);
    if (crudo) {
      const datos = JSON.parse(crudo) as Record<string, unknown>;
      if (datos && typeof datos === 'object') {
        for (const [uid, valor] of Object.entries(datos)) {
          if (
            typeof uid === 'string' &&
            uid.length > 0 &&
            typeof valor === 'number' &&
            Number.isFinite(valor) &&
            ahora - valor <= INTERVALO_REENVIO_VERIFICACION_MS
          ) {
            resultado[uid] = valor;
          }
        }
      }
    }
  } catch {
    for (const [uid, valor] of enviosMemoria.entries()) {
      if (ahora - valor <= INTERVALO_REENVIO_VERIFICACION_MS) {
        resultado[uid] = valor;
      }
    }
  }
  return resultado;
}

export function ultimoEnvioVerificacion(uid: string, ahora = Date.now()): number | null {
  if (!uid) return null;
  const mapa = leerMapaEnvios(ahora);
  const valor = mapa[uid];
  if (typeof valor === 'number') return valor;
  const enMemoria = enviosMemoria.get(uid);
  if (typeof enMemoria === 'number' && ahora - enMemoria <= INTERVALO_REENVIO_VERIFICACION_MS) {
    return enMemoria;
  }
  return null;
}

// Solo se llama tras confirmar que el envío salió bien.
export function registrarEnvioVerificacion(uid: string, ahora = Date.now()): number {
  if (!uid) return ahora;
  enviosMemoria.set(uid, ahora);
  const mapa = leerMapaEnvios(ahora);
  mapa[uid] = ahora;
  try {
    localStorage.setItem(CLAVE_ENVIO_VERIFICACION, JSON.stringify(mapa));
  } catch {
    // Sin localStorage queda en memoria de esta pestaña.
  }
  return ahora;
}

export function marcarOrigenRegistro(): void {
  origenRegistroMemoria = true;
  try {
    sessionStorage.setItem(CLAVE_ORIGEN_REGISTRO, '1');
  } catch {
    // Sin sessionStorage queda en memoria de esta pestaña.
  }
}

export function tieneOrigenRegistro(): boolean {
  try {
    const guardado = sessionStorage.getItem(CLAVE_ORIGEN_REGISTRO);
    if (guardado !== null) return guardado === '1';
  } catch {
    // Usa respaldo en memoria.
  }
  return origenRegistroMemoria;
}

export function limpiarOrigenRegistro(): void {
  origenRegistroMemoria = false;
  try {
    sessionStorage.removeItem(CLAVE_ORIGEN_REGISTRO);
  } catch {
    // Nada que limpiar.
  }
}

// D-153 (T10.351): marca fija de esta pestana para que /transferencias sobreviva a iniciar sesion,
// crear cuenta, verificar correo y completar perfil (nunca guarda una ruta libre).
export function marcarDestinoTransferencias(): void {
  destinoTransferenciasMemoria = true;
  try {
    sessionStorage.setItem(CLAVE_DESTINO_TRANSFERENCIAS, '1');
  } catch {
    // Queda en memoria de esta pestana.
  }
}

export function tieneDestinoTransferencias(): boolean {
  try {
    const guardado = sessionStorage.getItem(CLAVE_DESTINO_TRANSFERENCIAS);
    if (guardado !== null) return guardado === '1';
  } catch {
    // Usa respaldo en memoria.
  }
  return destinoTransferenciasMemoria;
}

export function limpiarDestinoTransferencias(): void {
  destinoTransferenciasMemoria = false;
  try {
    sessionStorage.removeItem(CLAVE_DESTINO_TRANSFERENCIAS);
  } catch {
    // Nada que limpiar.
  }
}

// Aviso unico tras aceptar una transferencia: recuerda conectar cuenta de cobro para anticipos.
export function marcarAvisoTransferenciaAceptada(barberiaId: string, nombreBarberia: string): void {
  avisosTransferenciaAceptadaMemoria.set(barberiaId, nombreBarberia);
  try {
    sessionStorage.setItem(PREFIJO_TRANSFERENCIA_ACEPTADA + barberiaId, nombreBarberia);
  } catch {
    // Queda en memoria de esta pestana.
  }
}

export function leerAvisoTransferenciaAceptada(barberiaId: string): string | null {
  try {
    const guardado = sessionStorage.getItem(PREFIJO_TRANSFERENCIA_ACEPTADA + barberiaId);
    if (guardado !== null) return guardado;
  } catch {
    // Usa respaldo en memoria.
  }
  return avisosTransferenciaAceptadaMemoria.get(barberiaId) ?? null;
}

export function limpiarAvisoTransferenciaAceptada(barberiaId: string): void {
  avisosTransferenciaAceptadaMemoria.delete(barberiaId);
  try {
    sessionStorage.removeItem(PREFIJO_TRANSFERENCIA_ACEPTADA + barberiaId);
  } catch {
    // Nada que limpiar.
  }
}

export function esMensajeVerificacionCorreo(dato: unknown): dato is MensajeVerificacionCorreo {
  if (!dato || typeof dato !== 'object' || Array.isArray(dato)) return false;
  const claves = Object.keys(dato);
  const registro = dato as { tipo?: unknown; origen?: unknown };
  if (registro.tipo === 'correo_verificado' && claves.length === 1) return true;
  if (
    registro.tipo === 'sesion_lista' &&
    claves.length === 2 &&
    (registro.origen === 'registro' || registro.origen === 'acceso')
  ) {
    return true;
  }
  return false;
}

export function crearCanalVerificacion(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  try {
    return new BroadcastChannel(CANAL_VERIFICACION_CORREO);
  } catch {
    return null;
  }
}

export function emitirMensajeVerificacion(mensaje: MensajeVerificacionCorreo): boolean {
  const canal = crearCanalVerificacion();
  if (!canal) return false;
  try {
    canal.postMessage(mensaje);
    return true;
  } catch {
    return false;
  } finally {
    canal.close();
  }
}

export function reiniciarEstadoVerificacionPruebas(): void {
  enviosMemoria.clear();
  origenRegistroMemoria = false;
  destinoTransferenciasMemoria = false;
  avisosTransferenciaAceptadaMemoria.clear();
}
