// Acciones de Firebase Authentication que usa el panel (D-40, AUT-01, AUT-02, AUT-07). Los errores
// salen tal cual (FirebaseError con code 'auth/...'); los traduce textos/errores.ts.
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';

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

export function enviarVerificacion(usuario: User): Promise<void> {
  return sendEmailVerification(usuario);
}

// AUT-07: sin endpoint de la API; Firebase envia el enlace.
export function enviarRecuperacion(correo: string): Promise<void> {
  return sendPasswordResetEmail(autenticacionFirebase(), correo);
}

// Tras el canje la sesion es solo la de la API: la de Firebase se cierra (un fallo no importa, vive
// en memoria).
export async function cerrarFirebase(): Promise<void> {
  await signOut(autenticacionFirebase()).catch(() => undefined);
}
