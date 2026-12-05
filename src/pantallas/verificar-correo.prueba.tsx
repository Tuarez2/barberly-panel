import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { canjeCorrecto, crearApiFalsa, errorApi, json, perfil } from '@/pruebas/api-falsa';
import {
  crearUsuarioFalso,
  firebaseFalso,
  sendEmailVerification,
  signOut,
} from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

// Entra con correo y contraseña; el primer canje responde CORREO_NO_VERIFICADO.
async function llegarAVerificar(...respuestasCanje: Parameters<typeof canjeCorrecto>[]) {
  const usuario = crearUsuarioFalso({ tokens: ['token-sin-verificar', 'token-verificado'] });
  firebaseFalso.entregar(usuario);
  const api = crearApiFalsa();
  api.responder(
    'POST /autenticacion/firebase',
    () => errorApi('CORREO_NO_VERIFICADO', 403),
    ...respuestasCanje.map((argumentos) => canjeCorrecto(...argumentos)),
  );
  api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
  const { enrutador } = renderizarPanel('/iniciar-sesion');
  await screen.findByRole('heading', { name: 'Qué bueno verte' });
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@correo.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  await screen.findByRole('heading', { name: 'Verifica tu correo' });
  return { api, usuario, enrutador };
}

describe('Verifica tu correo (D-40, AUT-01)', () => {
  it('sin usuario de Firebase en memoria lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/verificar-correo');

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });

  it('"Ya verifiqué" recarga el usuario, pide un ID token nuevo, canjea y entra', async () => {
    const { api, usuario, enrutador } = await llegarAVerificar([true]);

    fireEvent.click(screen.getByRole('button', { name: 'Ya verifiqué' }));

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(usuario.reload).toHaveBeenCalled();
    expect(usuario.getIdToken).toHaveBeenLastCalledWith(true);
    expect(api.solicitudes('POST /autenticacion/firebase')[1]?.cuerpo).toEqual({
      idToken: 'token-verificado',
      dispositivo: 'panel web',
    });
    expect(signOut).toHaveBeenCalled();
  });

  it('si el correo sigue sin verificar lo dice y sigue en la pantalla', async () => {
    const { enrutador } = await llegarAVerificar();

    fireEvent.click(screen.getByRole('button', { name: 'Ya verifiqué' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Todavía no vemos tu correo verificado. Abre el enlace que te enviamos.',
    );
    expect(rutaActual(enrutador)).toBe('/verificar-correo');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('"Reenviar correo" envia otro enlace', async () => {
    await llegarAVerificar();

    fireEvent.click(screen.getByRole('button', { name: 'Reenviar correo' }));

    expect(
      await screen.findByText('Te enviamos otro correo. Revisa también la carpeta de spam.'),
    ).toBeInTheDocument();
    expect(sendEmailVerification).toHaveBeenCalledTimes(2);
  });

  it('"Usar otra cuenta" cierra Firebase y vuelve a /iniciar-sesion', async () => {
    const { enrutador } = await llegarAVerificar();

    fireEvent.click(screen.getByRole('button', { name: 'Usar otra cuenta' }));

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(signOut).toHaveBeenCalled();
    expect(firebaseFalso.auth.currentUser).toBeNull();
  });
});
