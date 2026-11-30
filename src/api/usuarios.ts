// Perfil del usuario autenticado (DERCAS §10.2, AUT-05, D-40).
import { pedir } from './cliente';
import type { EntradaEdicionPerfil, UsuarioSesion } from './contrato';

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
