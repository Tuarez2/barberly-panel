import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
    'POST /autenticacion/panel/firebase',
    () => errorApi('CORREO_NO_VERIFICADO', 403),
    ...respuestasCanje.map((argumentos) => canjeCorrecto(...argumentos)),
  );
  api.responder(
    'POST /autenticacion/correo-verificacion',
    () => new Response(null, { status: 204 }),
  );
  api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
  const { enrutador } = renderizarPanel('/iniciar-sesion');
  await screen.findByRole('heading', { name: 'Hola de nuevo' });
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@correo.com' } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  await screen.findByRole('heading', { name: 'Verifica tu correo' });
  // Espera a que terminen los efectos pasivos (listeners de focus y visibilitychange).
  await act(async () => undefined);
  return { api, usuario, enrutador };
}

describe('Verifica tu correo (D-40, AUT-01)', () => {
  it('sin usuario de Firebase en memoria lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/verificar-correo');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });

  it('"Ya verifiqué" recarga el usuario, pide un ID token nuevo, canjea y entra', async () => {
    const { api, usuario, enrutador } = await llegarAVerificar([true]);

    fireEvent.click(screen.getByRole('button', { name: 'Ya verifiqué' }));

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(usuario.reload).toHaveBeenCalled();
    expect(usuario.getIdToken).toHaveBeenLastCalledWith(true);
    expect(api.solicitudes('POST /autenticacion/panel/firebase')[1]?.cuerpo).toEqual({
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

  it('"Reenviar correo" solicita otro enlace a la API', async () => {
    const { api } = await llegarAVerificar();

    fireEvent.click(screen.getByRole('button', { name: 'Reenviar correo' }));

    expect(
      await screen.findByText('Te enviamos otro correo. Revisa también la carpeta de spam.'),
    ).toBeInTheDocument();
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(2);
    expect(sendEmailVerification).not.toHaveBeenCalled();
  });

  it('"Usar otra cuenta" cierra Firebase y vuelve a /iniciar-sesion', async () => {
    const { enrutador } = await llegarAVerificar();

    fireEvent.click(screen.getByRole('button', { name: 'Usar otra cuenta' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(signOut).toHaveBeenCalled();
    expect(firebaseFalso.auth.currentUser).toBeNull();
  });

  it('D-81: al volver el foco a la pestaña comprueba sola la verificación y entra', async () => {
    const { api, usuario, enrutador } = await llegarAVerificar([true]);

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(usuario.reload).toHaveBeenCalledTimes(1);
    expect(usuario.getIdToken).toHaveBeenLastCalledWith(true);
    expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(2);
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(1);
    expect(sendEmailVerification).not.toHaveBeenCalled();
  });

  it('D-81: al volver visible la pestaña (visibilitychange) comprueba sola y entra', async () => {
    const { usuario, enrutador } = await llegarAVerificar([true]);
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(usuario.reload).toHaveBeenCalledTimes(1);
  });

  it('D-81: si al volver a la pestaña sigue sin verificar, no muestra error ni reenvía correo', async () => {
    const { api, usuario, enrutador } = await llegarAVerificar();

    act(() => {
      window.dispatchEvent(new Event('focus'));
    });

    await waitFor(() => expect(usuario.reload).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/verificar-correo');
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(1);
    expect(sendEmailVerification).not.toHaveBeenCalled();
  });

  it('D-81: respeta el intervalo mínimo de 5 s entre comprobaciones automáticas', async () => {
    const ahora = vi.spyOn(Date, 'now');
    ahora.mockReturnValue(10_000);
    const { usuario } = await llegarAVerificar();

    // Primera vuelta a la pestaña: comprueba.
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(usuario.reload).toHaveBeenCalledTimes(1));

    // 2 segundos después: no vuelve a comprobar.
    ahora.mockReturnValue(12_000);
    act(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(usuario.reload).toHaveBeenCalledTimes(1);

    // 5 segundos después de la primera comprobación: vuelve a comprobar.
    ahora.mockReturnValue(15_000);
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(usuario.reload).toHaveBeenCalledTimes(2));
  });
});
