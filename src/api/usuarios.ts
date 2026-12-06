// Perfil del usuario autenticado (DERCAS §10.2, AUT-05, D-40, D-53, D-56).
import { pedir } from './cliente';
import type {
  DatosTerminosAceptados,
  EntradaEdicionPerfil,
  EntradaEliminarCuenta,
  FotoPerfil,
  UsuarioSesion,
} from './contrato';

// D-56: la API acepta JPEG o PNG (por contenido) de hasta 5 MB en el campo `imagen`.
export const TIPOS_FOTO_PERFIL = ['image/jpeg', 'image/png'];
export const BYTES_MAXIMOS_FOTO_PERFIL = 5 * 1024 * 1024;

export function fotoPerfilValida(archivo: File): boolean {
  return TIPOS_FOTO_PERFIL.includes(archivo.type) && archivo.size <= BYTES_MAXIMOS_FOTO_PERFIL;
}

// AUT-05: nombre y telefono, al menos uno; el correo no cambia en el MVP. Tambien completa el perfil
// de un usuario creado por Firebase (D-40).
export async function editarPerfil(entrada: EntradaEdicionPerfil): Promise<UsuarioSesion> {
  const { datos } = await pedir<UsuarioSesion>('/usuarios/yo', {
    metodo: 'PATCH',
    cuerpo: entrada,
    autenticado: true,
  });
  return datos;
}

// D-56: sube o reemplaza la foto de perfil privada del usuario.
export async function subirFotoPerfil(imagen: File): Promise<FotoPerfil> {
  const cuerpo = new FormData();
  cuerpo.append('imagen', imagen);
  const { datos } = await pedir<FotoPerfil>('/usuarios/yo/foto', {
    metodo: 'PUT',
    cuerpo,
    autenticado: true,
  });
  return datos;
}

// D-56: quita la foto de perfil del usuario.
export async function quitarFotoPerfil(): Promise<void> {
  await pedir<undefined>('/usuarios/yo/foto', {
    metodo: 'DELETE',
    autenticado: true,
  });
}

// D-56, RNF-22, RN-CTA-B, RN-CTA-C: elimina (anonimiza) la cuenta tras confirmacion y reautenticacion.
export async function eliminarCuenta(entrada: EntradaEliminarCuenta): Promise<void> {
  await pedir<undefined>('/usuarios/yo', {
    metodo: 'DELETE',
    cuerpo: entrada,
    autenticado: true,
  });
}

// D-53, RN-CTA-A: registra la aceptacion de la version vigente de Terminos y Politica de privacidad.
export async function aceptarTerminos(version: string): Promise<DatosTerminosAceptados> {
  const { datos } = await pedir<DatosTerminosAceptados>('/usuarios/yo/aceptar-terminos', {
    metodo: 'POST',
    cuerpo: { version },
    autenticado: true,
  });
  return datos;
}
