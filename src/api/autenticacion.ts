// Endpoints de autenticacion del panel (DERCAS §10.2, AUT-01 a AUT-04, AUT-08, D-17, D-18, D-40).
import { pedir } from './cliente';
import type {
  DatosRenovacion,
  DatosSesionFirebase,
  EntradaCanjeFirebase,
  PerfilUsuario,
} from './contrato';

// D-40: canjea el ID token de Firebase por la sesion de la API. Es publica: un 401 aqui no toca la
// sesion local.
export async function canjearFirebase(entrada: EntradaCanjeFirebase): Promise<DatosSesionFirebase> {
  const { datos } = await pedir<DatosSesionFirebase>('/autenticacion/firebase', {
    metodo: 'POST',
    cuerpo: entrada,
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

// AUT-04, D-17: publica; rota el token de renovacion.
export async function renovar(tokenRenovacion: string): Promise<DatosRenovacion> {
  const { datos } = await pedir<DatosRenovacion>('/autenticacion/renovar', {
    metodo: 'POST',
    cuerpo: { tokenRenovacion },
  });
  return datos;
}

// AUT-03, D-17: 204 aunque el token ya estuviera revocado.
export async function cerrarSesion(tokenRenovacion: string, senal?: AbortSignal): Promise<void> {
  await pedir<void>('/autenticacion/cerrar-sesion', {
    metodo: 'POST',
    cuerpo: { tokenRenovacion },
    autenticado: true,
    senal,
  });
}

// AUT-08, D-18: solo membresias ACTIVO de barberias activas; perfilCompleto (D-40).
export async function consultarPerfil(): Promise<PerfilUsuario> {
  const { datos } = await pedir<PerfilUsuario>('/usuarios/yo', { autenticado: true });
  return datos;
}
