// Endpoints de autenticacion del panel (DERCAS §10.2, AUT-01 a AUT-04, AUT-08, D-17, D-18, D-40, D-149).
// Solo las tres rutas /autenticacion/panel/* usan credentials: 'include' para la cookie HttpOnly.
import { pedir } from './cliente';
import type {
  DatosRenovacionPanel,
  DatosSesionPanel,
  EntradaCanjeFirebase,
  PerfilUsuario,
  SesionAbierta,
} from './contrato';

// D-40, D-149, D-154: canjea el ID token de Firebase por la sesion del panel (cookie HttpOnly + tokenAcceso).
export async function canjearFirebase(
  entrada: EntradaCanjeFirebase,
  senal?: AbortSignal,
): Promise<DatosSesionPanel> {
  const { datos } = await pedir<DatosSesionPanel>('/autenticacion/panel/firebase', {
    metodo: 'POST',
    cuerpo: entrada,
    conCredenciales: true,
    senal,
  });
  return datos;
}

// D-81: solicita a la API el correo propio de verificacion con enlace hacia /accion-cuenta.
export async function solicitarCorreoVerificacion(idToken: string): Promise<void> {
  await pedir<void>('/autenticacion/correo-verificacion', {
    metodo: 'POST',
    cuerpo: { idToken },
  });
}

// AUT-07, D-81: solicita a la API el correo propio de recuperacion (202 neutro).
export async function solicitarRecuperacionClave(correo: string): Promise<void> {
  await pedir<{ enviado: true }>('/autenticacion/recuperar-clave', {
    metodo: 'POST',
    cuerpo: { correo },
  });
}

// AUT-04, D-17, D-149, D-154: rota la cookie HttpOnly y devuelve un token de acceso nuevo.
export async function renovar(senal?: AbortSignal): Promise<DatosRenovacionPanel> {
  const { datos } = await pedir<DatosRenovacionPanel>('/autenticacion/panel/renovar', {
    metodo: 'POST',
    conCredenciales: true,
    senal,
  });
  return datos;
}

// AUT-03, D-17, D-149: cierra la sesion usando solo la cookie HttpOnly; responde 204 y la limpia.
export async function cerrarSesion(senal?: AbortSignal): Promise<void> {
  await pedir<void>('/autenticacion/panel/cerrar-sesion', {
    metodo: 'POST',
    conCredenciales: true,
    esperar204: true,
    senal,
  });
}

// D-154 (T10.352): sesiones vigentes del usuario autenticado.
export async function listarSesiones(senal?: AbortSignal): Promise<SesionAbierta[]> {
  const { datos } = await pedir<SesionAbierta[]>('/usuarios/yo/sesiones', {
    autenticado: true,
    senal,
  });
  return datos;
}

// D-154 (T10.352): cierra una sesión individual (distinta de la actual).
export async function cerrarSesionPorId(sesionId: string): Promise<void> {
  await pedir<void>(`/usuarios/yo/sesiones/${encodeURIComponent(sesionId)}`, {
    metodo: 'DELETE',
    autenticado: true,
  });
}

// D-149 (T10.334): tras cambiar la contraseña o desde Sesiones abiertas, revoca las demás sesiones.
export async function cerrarOtrasSesiones(idToken: string): Promise<void> {
  await pedir<void>('/usuarios/yo/sesiones/cerrar-otras', {
    metodo: 'POST',
    cuerpo: { idToken },
    autenticado: true,
  });
}

// D-149 (T10.334): tras restablecer contraseña en /accion-cuenta, revoca todas las sesiones.
export async function cerrarTodasSesiones(idToken: string): Promise<void> {
  await pedir<void>('/autenticacion/cerrar-sesiones', {
    metodo: 'POST',
    cuerpo: { idToken },
  });
}

// AUT-08, D-18: solo membresias ACTIVO de barberias activas; perfilCompleto (D-40).
export async function consultarPerfil(): Promise<PerfilUsuario> {
  const { datos } = await pedir<PerfilUsuario>('/usuarios/yo', { autenticado: true });
  return datos;
}
