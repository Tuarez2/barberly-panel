// Acciones de Firebase Authentication que usa el panel (D-40, AUT-01, AUT-02, AUT-07). Los errores
// salen tal cual (FirebaseError con code 'auth/...'); los traduce textos/errores.ts.
import {
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
  verifyPasswordResetCode,
} from 'firebase/auth';

import { solicitarCorreoVerificacion, solicitarRecuperacionClave } from '@/api/autenticacion';

import { autenticacionFirebase } from './config';

export async function entrarConGoogle(): Promise<User> {
  const proveedor = new GoogleAuthProvider();
  // Deja elegir la cuenta aunque el navegador ya tenga una de Google abierta.
  proveedor.setCustomParameters({ prompt: 'select_account' });
  const { user } = await signInWithPopup(autenticacionFirebase(), proveedor);
  return user;
}

export async function entrarConCorreo(correo: string, clave: string): Promise<User> {
  const { user } = await signInWithEmailAndPassword(autenticacionFirebase(), correo, clave);
  return user;
}

// El nombre va al perfil de Firebase: la API lo toma del token al crear el usuario (D-40). Si falla
// se ignora (como en la app): la cuenta ya existe y el canje debe seguir.
export async function crearCuenta(nombre: string, correo: string, clave: string): Promise<User> {
  const { user } = await createUserWithEmailAndPassword(autenticacionFirebase(), correo, clave);
  await updateProfile(user, { displayName: nombre }).catch(() => undefined);
  return user;
}

// Usuario de Firebase de esta pestaña (en memoria), p. ej. el que espera verificar su correo.
export function usuarioActual(): User | null {
  return autenticacionFirebase().currentUser;
}

// D-81, D-151: fuerza renovación del ID token para que incluya el displayName recién guardado
// antes de que la API genere el correo propio hacia /accion-cuenta.
export async function enviarVerificacion(usuario: User): Promise<void> {
  const idToken = await usuario.getIdToken(true);
  await solicitarCorreoVerificacion(idToken);
}

// D-151 (T10.341): borra la cuenta de Firebase sin verificar al corregir un correo mal escrito.
export async function eliminarCuentaSinVerificar(usuario: User): Promise<void> {
  await deleteUser(usuario);
}

// AUT-07, D-81: la API responde 202 neutro y envia el correo propio hacia /accion-cuenta.
export function enviarRecuperacion(correo: string): Promise<void> {
  return solicitarRecuperacionClave(correo);
}

// D-81: acciones de cuenta en /accion-cuenta usando siempre la configuracion fija del panel
// (nunca el apiKey que pueda llegar en la URL).
export function aplicarVerificacionCorreo(codigo: string): Promise<void> {
  return applyActionCode(autenticacionFirebase(), codigo);
}

export function comprobarCodigoRecuperacion(codigo: string): Promise<string> {
  return verifyPasswordResetCode(autenticacionFirebase(), codigo);
}

export function confirmarNuevaClave(codigo: string, claveNueva: string): Promise<void> {
  return confirmPasswordReset(autenticacionFirebase(), codigo, claveNueva);
}

// Tras el canje la sesion es solo la de la API: la de Firebase se cierra (un fallo no importa, vive
// en memoria).
export async function cerrarFirebase(): Promise<void> {
  await signOut(autenticacionFirebase()).catch(() => undefined);
}

export interface ResultadoCambioClave {
  idToken: string | null;
  errorToken?: unknown;
}

// D-56, D-149 (ajuste 6): cambia la contraseña en Firebase tras reautenticar con la actual, pide un
// idToken renovado (forzado) despues de updatePassword y antes de cerrar Firebase. Si updatePassword
// ya tuvo exito y falla solo getIdToken(true), devuelve idToken: null para avisar que la contraseña
// si cambio pero no se pudieron cerrar las demas sesiones. Nunca guarda contraseñas.
export async function cambiarClaveConCorreo(entrada: {
  correo: string;
  claveActual: string;
  claveNueva: string;
}): Promise<ResultadoCambioClave> {
  const instancia = autenticacionFirebase();
  try {
    const usuario = instancia.currentUser
      ? (
          await reauthenticateWithCredential(
            instancia.currentUser,
            EmailAuthProvider.credential(entrada.correo, entrada.claveActual),
          )
        ).user
      : (await signInWithEmailAndPassword(instancia, entrada.correo, entrada.claveActual)).user;
    if (
      Array.isArray(usuario.providerData) &&
      usuario.providerData.length > 0 &&
      !usuario.providerData.some((proveedor) => proveedor.providerId === 'password')
    ) {
      throw Object.assign(new Error('auth/solo-google'), { code: 'auth/solo-google' });
    }
    await updatePassword(usuario, entrada.claveNueva);
    try {
      const idToken = await usuario.getIdToken(true);
      return { idToken };
    } catch (errorToken) {
      return { idToken: null, errorToken };
    }
  } finally {
    await cerrarFirebase();
  }
}

// D-149 (T10.334): en /accion-cuenta, tras confirmPasswordReset, inicia sesion en Firebase solo
// para obtener un idToken reciente y cierra Firebase enseguida sin guardar la contraseña.
export async function obtenerIdTokenTrasRestablecer(entrada: {
  correo: string;
  claveNueva: string;
}): Promise<string> {
  const instancia = autenticacionFirebase();
  try {
    const { user } = await signInWithEmailAndPassword(
      instancia,
      entrada.correo,
      entrada.claveNueva,
    );
    return await user.getIdToken(true);
  } finally {
    await cerrarFirebase();
  }
}

export interface ReautenticacionSensible {
  idToken: string;
  eliminarCuentaFirebase: () => Promise<void>;
  cerrarSesionFirebase: () => Promise<void>;
}

function prepararReautenticacion(usuario: User, idToken: string): ReautenticacionSensible {
  return {
    idToken,
    eliminarCuentaFirebase: async () => {
      try {
        await deleteUser(usuario);
      } finally {
        await cerrarFirebase();
      }
    },
    cerrarSesionFirebase: cerrarFirebase,
  };
}

// D-56, D-153: reautentica con correo y contraseña para obtener un ID token reciente (<= 5 min)
// antes de una acción sensible (eliminar cuenta, cerrar o transferir una barbería).
export async function reautenticarConCorreo(entrada: {
  correo: string;
  clave: string;
}): Promise<ReautenticacionSensible> {
  const instancia = autenticacionFirebase();
  const usuario = instancia.currentUser
    ? (
        await reauthenticateWithCredential(
          instancia.currentUser,
          EmailAuthProvider.credential(entrada.correo, entrada.clave),
        )
      ).user
    : (await signInWithEmailAndPassword(instancia, entrada.correo, entrada.clave)).user;
  const idToken = await usuario.getIdToken(true);
  return prepararReautenticacion(usuario, idToken);
}

// D-56, D-153: reautentica con Google para obtener un ID token reciente (<= 5 min).
export async function reautenticarConGoogle(): Promise<ReautenticacionSensible> {
  const usuario = await entrarConGoogle();
  const idToken = await usuario.getIdToken(true);
  return prepararReautenticacion(usuario, idToken);
}
