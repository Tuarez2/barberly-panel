// Perfil del usuario autenticado (DERCAS §10.2, AUT-05, AUT-06, D-05).
import { pedir } from './cliente';
import type { EntradaCambioClave, EntradaEdicionPerfil, UsuarioSesion } from './contrato';

// AUT-05: nombre y telefono, al menos uno; el correo no cambia en el MVP.
export async function editarPerfil(entrada: EntradaEdicionPerfil): Promise<UsuarioSesion> {
  const { datos } = await pedir<UsuarioSesion>('/usuarios/yo', {
    metodo: 'PATCH',
    cuerpo: entrada,
    autenticado: true,
  });
  return datos;
}

// AUT-06, D-05: 204. Con la actual incorrecta responde CREDENCIALES_INVALIDAS (401), que no cierra
// la sesion: el cliente solo la borra ante AUTENTICACION_REQUERIDA.
export async function cambiarClave(entrada: EntradaCambioClave): Promise<void> {
  await pedir<void>('/usuarios/yo/clave', { metodo: 'PATCH', cuerpo: entrada, autenticado: true });
}
