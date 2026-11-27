// Endpoints de autenticacion del panel (DERCAS §10.2, AUT-01 a AUT-04, AUT-08, D-14, D-16 a D-18).
import { pedir } from './cliente';
import type {
  DatosRenovacion,
  DatosSesion,
  EntradaInicioSesion,
  EntradaRegistro,
  PerfilUsuario,
} from './contrato';

// AUT-01: responde 201 con los mismos tokens que el inicio de sesion.
export async function registrar(entrada: EntradaRegistro): Promise<DatosSesion> {
  const { datos } = await pedir<DatosSesion>('/autenticacion/registro', {
    metodo: 'POST',
    cuerpo: entrada,
  });
  return datos;
}

export async function iniciarSesion(entrada: EntradaInicioSesion): Promise<DatosSesion> {
  const { datos } = await pedir<DatosSesion>('/autenticacion/iniciar-sesion', {
    metodo: 'POST',
    cuerpo: entrada,
  });
  return datos;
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

// AUT-08, D-18: solo membresias ACTIVO de barberias activas.
export async function consultarPerfil(): Promise<PerfilUsuario> {
  const { datos } = await pedir<PerfilUsuario>('/usuarios/yo', { autenticado: true });
  return datos;
}
