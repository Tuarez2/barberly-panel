// Codigo de error de la API o de Firebase → texto para la persona (api/docs/errores.md,
// identidad-visual.md §7). Nunca se muestra el mensaje crudo del servidor ni el stack.
import { ErrorApi } from '@/api/cliente';

const SIN_CONEXION = 'No hay conexión. Revisa tu internet e intenta de nuevo.';
const DEMASIADOS_INTENTOS = 'Demasiados intentos. Espera unos minutos e intenta de nuevo.';
const CREDENCIALES = 'Correo o contraseña incorrectos.';
const CORREO_EN_USO = 'Ya existe una cuenta con ese correo. Inicia sesión.';

const MENSAJES: Record<string, string> = {
  SIN_CONEXION,
  DATOS_INVALIDOS: 'Revisa los datos marcados.',
  AUTENTICACION_REQUERIDA: 'Tu sesión terminó. Inicia sesión de nuevo.',
  TOKEN_VENCIDO: 'Tu sesión terminó. Inicia sesión de nuevo.',
  PLAN_PRO_REQUERIDO: 'Disponible en Pro',
  LIMITE_BARBEROS: 'Alcanzaste el límite de barberos activos de tu plan.',
  ACCESO_DENEGADO: 'No tienes permiso para hacer esto.',
  TERMINOS_PENDIENTES:
    'Debes aceptar los Términos de uso y la Política de privacidad vigentes para continuar.',
  NO_ENCONTRADO: 'No encontramos lo que buscabas.',
  FUERA_DE_HORARIO: 'Ese horario queda fuera del horario de atención de la barbería.',
  BARBERO_CON_CITAS: 'Este barbero tiene citas futuras: cancélalas antes de desactivarlo.',
  ULTIMO_PROPIETARIO: 'La barbería necesita al menos un propietario activo.',
  ANTICIPO_NO_DISPONIBLE:
    'El anticipo aún no está disponible. Se habilitará cuando activemos los pagos en línea.',
  UBICACION_REQUERIDA: 'Puedes mover el pin para ajustar la ubicación de tu barbería.',
  BARBERIA_PAUSADA: 'La barbería está pausada y no admite reservas nuevas.',
  BARBERIA_CON_PENDIENTES:
    'Hay citas vigentes, devoluciones o pagos pendientes que impiden completar esta acción.',
  PLAZO_REAPERTURA_VENCIDO: 'Ya venció el plazo de 90 días para reabrir esta barbería.',
  TRANSFERENCIA_PENDIENTE: 'Ya existe una solicitud de transferencia pendiente para esta barbería.',
  ANTICIPO_SUPERA_PRECIO:
    'El anticipo ya pagado por el cliente supera el precio del servicio elegido.',
  HORARIO_OCUPADO: 'Ese horario ya está ocupado.',
  BLOQUEO_REPETIDO: 'Ya existe un bloqueo que cubre ese horario.',
  BARBERO_NO_DISPONIBLE: 'El barbero tiene un bloqueo o día libre en ese horario.',
  CRUCE_DEL_CLIENTE: 'El cliente ya tiene otra cita que se cruza con la nueva duración.',
  SERVICIO_NO_OFRECIDO: 'Este barbero no ofrece el servicio elegido.',
  RECURSO_INACTIVO: 'Ese servicio o barbero ya no está activo.',
  TRANSICION_INVALIDA: 'Esta cita ya no admite esa acción.',
  RESENA_YA_REPORTADA: 'Ya reportaste esta reseña.',
  LIMITE_PORTAFOLIO: 'Este barbero ya alcanzó el máximo de 30 fotos en su portafolio.',
  REAUTENTICACION_REQUERIDA:
    'Tu confirmación venció. Vuelve a confirmar tu identidad e intenta de nuevo.',
  PROPIETARIO_CON_BARBERIA_ACTIVA:
    'Eres propietario de una barbería activa. Primero cierra la barbería o transfiere su propiedad desde Barbería.',
  SESION_ACTUAL_NO_REVOCABLE: 'No puedes cerrar este dispositivo desde aquí. Usa «Cerrar sesión».',
  CUENTA_BARBERO_CON_CITAS:
    'Tienes citas futuras como barbero. Cancélalas o coordina con tu barbería antes de eliminar tu cuenta.',
  CORREO_REGISTRADO: CORREO_EN_USO,
  CORREO_NO_VERIFICADO: 'Verifica tu correo para continuar.',
  DEMASIADAS_SOLICITUDES: DEMASIADOS_INTENTOS,
  INTERNO: 'Algo salió mal de nuestro lado. Intenta de nuevo.',
};

// D-40: en el canje del ID token, AUTENTICACION_REQUERIDA y CORREO_REGISTRADO no hablan de una sesion
// abierta sino de la cuenta con la que se intento entrar.
const MENSAJES_CANJE: Record<string, string> = {
  AUTENTICACION_REQUERIDA: 'No pudimos validar tu cuenta. Intenta de nuevo.',
  CORREO_REGISTRADO:
    'Ese correo ya está vinculado con otra cuenta. Entra con el método que usaste la primera vez.',
};

// Firebase Authentication (D-40): FirebaseError trae code 'auth/...'.
const MENSAJES_FIREBASE: Record<string, string> = {
  'auth/invalid-credential': CREDENCIALES,
  'auth/invalid-login-credentials': CREDENCIALES,
  'auth/wrong-password': CREDENCIALES,
  'auth/user-not-found': CREDENCIALES,
  'auth/email-already-in-use': CORREO_EN_USO,
  'auth/account-exists-with-different-credential':
    'Ese correo ya tiene una cuenta. Entra con tu correo y contraseña.',
  'auth/weak-password':
    'Esa contraseña es muy débil. Usa al menos 8 caracteres, con letras y números.',
  'auth/invalid-email': 'Escribe un correo válido.',
  'auth/too-many-requests': DEMASIADOS_INTENTOS,
  'auth/network-request-failed': SIN_CONEXION,
  'auth/popup-closed-by-user': 'Cerraste la ventana de Google antes de terminar. Intenta de nuevo.',
  'auth/cancelled-popup-request':
    'Cerraste la ventana de Google antes de terminar. Intenta de nuevo.',
  'auth/user-cancelled': 'Cerraste la ventana de Google antes de terminar. Intenta de nuevo.',
  'auth/popup-blocked':
    'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.',
  'auth/solo-google':
    'Esta cuenta usa inicio de sesión con Google. Administra tu contraseña desde tu cuenta de Google.',
  'auth/requires-recent-login':
    'Tu confirmación venció. Vuelve a confirmar tu identidad e intenta de nuevo.',
  'auth/expired-action-code': 'Este enlace ya venció. Pide uno nuevo e intenta de nuevo.',
  'auth/invalid-action-code':
    'Este enlace ya se usó o no es válido. Pide uno nuevo e intenta de nuevo.',
  'auth/user-disabled': 'Esta cuenta está deshabilitada.',
};

const GENERICO = 'No pudimos completar la acción. Intenta de nuevo.';

// Sin importar firebase aqui: basta con el code de su error.
export function codigoFirebase(error: unknown): string | null {
  const codigo = (error as { code?: unknown } | null)?.code;
  return typeof codigo === 'string' && codigo.startsWith('auth/') ? codigo : null;
}

export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorApi) return MENSAJES[error.codigo] ?? GENERICO;
  const firebase = codigoFirebase(error);
  if (firebase) return MENSAJES_FIREBASE[firebase] ?? GENERICO;
  return GENERICO;
}

// Pantallas de acceso (D-40): errores de Firebase o del canje del ID token.
export function mensajeDeAcceso(error: unknown): string {
  const propio = error instanceof ErrorApi ? MENSAJES_CANJE[error.codigo] : undefined;
  return propio ?? mensajeDeError(error);
}

// DATOS_INVALIDOS trae { campo, mensaje } por cada problema (validar.ts de la API).
export function erroresPorCampo(error: unknown): Record<string, string> {
  if (!(error instanceof ErrorApi) || error.codigo !== 'DATOS_INVALIDOS') return {};
  if (!Array.isArray(error.detalles)) return {};
  const resultado: Record<string, string> = {};
  for (const detalle of error.detalles as { campo?: unknown; mensaje?: unknown }[]) {
    if (typeof detalle.campo === 'string' && typeof detalle.mensaje === 'string') {
      resultado[detalle.campo] ??= detalle.mensaje;
    }
  }
  return resultado;
}

export interface CitaConflictoPersonal {
  id: string;
  iniciaEn: string;
}

// RN-25, PO-10: BARBERO_CON_CITAS trae [{ id, iniciaEn }] en `detalles`.
export function citasEnConflictoPersonal(error: unknown): CitaConflictoPersonal[] {
  if (!(error instanceof ErrorApi) || error.codigo !== 'BARBERO_CON_CITAS') return [];
  if (!Array.isArray(error.detalles)) return [];
  return (error.detalles as { id?: unknown; iniciaEn?: unknown }[])
    .filter(
      (item): item is CitaConflictoPersonal =>
        typeof item.id === 'string' && typeof item.iniciaEn === 'string',
    )
    .map(({ id, iniciaEn }) => ({ id, iniciaEn }));
}
