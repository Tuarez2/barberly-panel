// Control de inactividad del panel web (E4D.BP, D-149, T10.333):
// - A las 12 h sin clic, tecla, toque ni desplazamiento, la sesion se cierra.
// - La hora de la ultima actividad se comparte entre pestañas en localStorage (max. 1 escritura/min);
//   si localStorage no esta disponible, usa la memoria de la pestaña.
// - Las consultas automaticas no cuentan como uso; tener abierto /tablero si cuenta (hasta 7 dias).
// - Se comprueba tambien al volver a la pestaña, al recuperar el foco y antes de cada renovacion.

export const CLAVE_ACTIVIDAD = 'barberly.ultimaActividad';
export const LIMITE_INACTIVIDAD_MS = 12 * 60 * 60 * 1000;
export const INTERVALO_GUARDADO_ACTIVIDAD_MS = 60 * 1000;

let ultimaActividadMemoria: number | null = null;
let ultimoGuardadoStorageMs = 0;
let tablerosActivos = 0;

function leerDeStorage(): number | null {
  try {
    const crudo = localStorage.getItem(CLAVE_ACTIVIDAD);
    if (!crudo) return null;
    const valor = Number(crudo);
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  } catch {
    return null;
  }
}

function escribirEnStorage(instanteMs: number): void {
  try {
    localStorage.setItem(CLAVE_ACTIVIDAD, String(instanteMs));
  } catch {
    // Sin localStorage se usa solo la memoria de la pestaña.
  }
}

export function limpiarActividad(): void {
  ultimaActividadMemoria = null;
  ultimoGuardadoStorageMs = 0;
  try {
    localStorage.removeItem(CLAVE_ACTIVIDAD);
  } catch {
    // Nada que borrar.
  }
}

export function leerUltimaActividad(): number | null {
  const deStorage = leerDeStorage();
  if (deStorage === null) return ultimaActividadMemoria;
  if (ultimaActividadMemoria === null) return deStorage;
  return Math.max(deStorage, ultimaActividadMemoria);
}

// Registra actividad real del usuario (o inicio/restauracion). En localStorage escribe como maximo
// una vez por minuto salvo que `forzar` sea true (p. ej. al entrar).
export function registrarActividad(ahoraMs = Date.now(), forzar = false): void {
  ultimaActividadMemoria = ahoraMs;
  if (forzar || ahoraMs - ultimoGuardadoStorageMs >= INTERVALO_GUARDADO_ACTIVIDAD_MS) {
    ultimoGuardadoStorageMs = ahoraMs;
    escribirEnStorage(ahoraMs);
  }
}

export function esTableroActivo(): boolean {
  if (tablerosActivos > 0) return true;
  return typeof window !== 'undefined' && window.location.pathname === '/tablero';
}

// Llamado por TableroTv en useEffect: mientras /tablero este montado, cuenta como uso activo.
export function marcarTableroActivo(): () => void {
  tablerosActivos += 1;
  registrarActividad(Date.now(), true);
  return () => {
    tablerosActivos = Math.max(0, tablerosActivos - 1);
  };
}

// Devuelve true si la sesion supero las 12 h sin actividad real y no esta en /tablero.
export function estaInactiva(ahoraMs = Date.now()): boolean {
  if (esTableroActivo()) {
    registrarActividad(ahoraMs);
    return false;
  }
  const ultima = leerUltimaActividad();
  if (ultima === null) return false;
  return ahoraMs - ultima >= LIMITE_INACTIVIDAD_MS;
}

export function tiempoRestanteActividadMs(ahoraMs = Date.now()): number {
  const ultima = leerUltimaActividad();
  if (ultima === null) return LIMITE_INACTIVIDAD_MS;
  return Math.max(0, ultima + LIMITE_INACTIVIDAD_MS - ahoraMs);
}

// Solo para pruebas: reinicia el estado en memoria entre casos.
export function reiniciarEstadoInactividad(): void {
  ultimaActividadMemoria = null;
  ultimoGuardadoStorageMs = 0;
  tablerosActivos = 0;
}
