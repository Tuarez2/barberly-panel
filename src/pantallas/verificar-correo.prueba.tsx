import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { canjeCorrecto, crearApiFalsa, errorApi, json, perfil } from '@/pruebas/api-falsa';
import {
  crearUsuarioFalso,
  deleteUser,
  ErrorFirebaseFalso,
  firebaseFalso,
  sendEmailVerification,
  signOut,
} from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CANAL_VERIFICACION_CORREO } from '@/sesion/verificacion-correo';

// Entra con correo y contraseña; el primer canje responde CORREO_NO_VERIFICADO.
async function llegarAVerificar(
  respuestasCanje: Parameters<typeof canjeCorrecto>[] = [],
  opciones: {
    correo?: string;
    uid?: string;
    desdeRegistro?: boolean;
    fallarEnvioInicial?: 'red' | '429';
  } = {},
) {
  const usuario = crearUsuarioFalso({
    uid: opciones.uid ?? 'uid-verif-1',
    correo: opciones.correo ?? 'ana@correo.com',
    tokens: ['token-sin-verificar', 'token-verificado'],
    emailVerified: false,
  });
  firebaseFalso.entregar(usuario);
  const api = crearApiFalsa();
  api.responder(
    'POST /autenticacion/panel/firebase',
    () => errorApi('CORREO_NO_VERIFICADO', 403),
    ...respuestasCanje.map((argumentos) => canjeCorrecto(...argumentos)),
  );
  if (opciones.fallarEnvioInicial === 'red') {
    api.responder(
      'POST /autenticacion/correo-verificacion',
      () => errorApi('INTERNO', 500),
      () => new Response(null, { status: 204 }),
    );
  } else if (opciones.fallarEnvioInicial === '429') {
    api.responder('POST /autenticacion/correo-verificacion', () =>
      errorApi('DEMASIADAS_SOLICITUDES', 429),
    );
  } else {
    api.responder(
      'POST /autenticacion/correo-verificacion',
      () => new Response(null, { status: 204 }),
    );
  }
  api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));

  if (opciones.desdeRegistro) {
    const { enrutador, container } = renderizarPanel('/registro');
    await screen.findByRole('heading', { name: 'Crea tu cuenta' });
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Ana Pérez' } });
    fireEvent.change(screen.getByLabelText('Correo'), {
      target: { value: opciones.correo ?? 'ana@correo.com' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await screen.findByRole('heading', { name: 'Verifica tu correo' });
    await act(async () => undefined);
    return { api, usuario, enrutador, container };
  }

  const { enrutador, container } = renderizarPanel('/iniciar-sesion');
  await screen.findByRole('heading', { name: 'Hola de nuevo' });
  fireEvent.change(screen.getByLabelText('Correo'), {
    target: { value: opciones.correo ?? 'ana@correo.com' },
  });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  await screen.findByRole('heading', { name: 'Verifica tu correo' });
  // Espera a que terminen los efectos pasivos (listeners de focus y visibilitychange).
  await act(async () => undefined);
  return { api, usuario, enrutador, container };
}

describe('Verifica tu correo (D-40, AUT-01, D-151)', () => {
  it('sin usuario de Firebase en memoria lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/verificar-correo');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });

  it('"Ya verifiqué" recarga el usuario, pide un ID token nuevo, canjea y entra', async () => {
    const { api, usuario, enrutador } = await llegarAVerificar([[true]]);

    fireEvent.click(screen.getByRole('button', { name: 'Ya verifiqué' }));

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(usuario.reload).toHaveBeenCalled();
    expect(usuario.getIdToken).toHaveBeenLastCalledWith(true);
    expect(api.solicitudes('POST /autenticacion/panel/firebase')[1]?.cuerpo).toEqual({
      idToken: 'token-verificado',
      dispositivo: 'Navegador en computadora',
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

  it('D-151: cuenta regresiva de 60 s desde el primer envío y "Reenviar correo" solicita otro enlace', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { api } = await llegarAVerificar();

      const botonReenviar = screen.getByRole('button', { name: /Reenviar en \d+ s/ });
      expect(botonReenviar).toBeDisabled();

      await act(async () => {
        vi.advanceTimersByTime(60_000);
      });

      const botonListo = await screen.findByRole('button', { name: 'Reenviar correo' });
      expect(botonListo).toBeEnabled();
      fireEvent.click(botonListo);

      expect(
        await screen.findByText('Te enviamos otro correo. Revisa también la carpeta de spam.'),
      ).toBeInTheDocument();
      expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(2);
      expect(sendEmailVerification).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('D-151: si falla el envío inicial muestra "No pudimos enviarte el correo", no guarda marca de 10 min y deja reenviar enseguida', async () => {
    const { api } = await llegarAVerificar([], { fallarEnvioInicial: 'red' });

    expect(screen.getByRole('alert')).toHaveTextContent('No pudimos enviarte el correo');
    expect(screen.queryByText(/Te enviamos un enlace a/)).not.toBeInTheDocument();
    expect(localStorage.length).toBe(0);
    const botonReenviar = screen.getByRole('button', { name: 'Reenviar correo' });
    expect(botonReenviar).toBeEnabled();

    fireEvent.click(botonReenviar);
    expect(
      await screen.findByText('Te enviamos otro correo. Revisa también la carpeta de spam.'),
    ).toBeInTheDocument();
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(2);
  });

  it('D-151: si reenviar responde 429 muestra aviso de espera (no error rojo) y bloquea 60 s', async () => {
    const { api } = await llegarAVerificar([], { fallarEnvioInicial: 'red' });
    api.responder('POST /autenticacion/correo-verificacion', () =>
      errorApi('DEMASIADAS_SOLICITUDES', 429),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reenviar correo' }));

    expect(
      await screen.findByText('Espera un momento antes de pedir otro correo.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reenviar en \d+ s/ })).toBeDisabled();
  });

  it('D-151: al iniciar sesión antes de 10 min no reenvía, avisa "Ya te enviamos un enlace hace poco" y no guarda el correo en el navegador', async () => {
    const base = 1_765_000_000_000;
    const espiaAhora = vi.spyOn(Date, 'now').mockReturnValue(base);
    try {
      const primera = await llegarAVerificar([], {
        uid: 'uid-antispam',
        correo: 'privado@gmail.com',
        desdeRegistro: true,
      });
      expect(primera.api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(1);
      expect(JSON.stringify({ ...localStorage })).not.toContain('privado@gmail.com');
      expect(JSON.stringify({ ...sessionStorage })).not.toContain('privado@gmail.com');

      // 3 minutos después, intenta iniciar sesión: NO reenvía y muestra el aviso.
      espiaAhora.mockReturnValue(base + 3 * 60_000);
      const segunda = await llegarAVerificar([], {
        uid: 'uid-antispam',
        correo: 'privado@gmail.com',
        desdeRegistro: false,
      });
      expect(segunda.api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(0);
      expect(screen.getByText('Ya te enviamos un enlace hace poco.')).toBeInTheDocument();
      // Pasaron 3 min (> 60 s), así que Reenviar manual está habilitado.
      expect(screen.getByRole('button', { name: 'Reenviar correo' })).toBeEnabled();
    } finally {
      espiaAhora.mockRestore();
    }
  });

  it('D-151: marco dividido, nota "Solo sirve el correo más reciente" y "Abrir Gmail" solo si termina en @gmail.com', async () => {
    const vistaNoGmail = await llegarAVerificar([], { correo: 'ana@empresa.com' });
    expect(vistaNoGmail.container.querySelector('.portada-acceso')).not.toBeNull();
    expect(screen.getByText('Solo sirve el correo más reciente.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Abrir Gmail/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Corregirlo' })).not.toBeInTheDocument();

    const vistaGmail = await llegarAVerificar([], {
      correo: 'Ana@GMAIL.com',
      uid: 'uid-gmail',
      desdeRegistro: true,
    });
    expect(vistaGmail.container.querySelector('.portada-acceso')).not.toBeNull();
    const enlaceGmail = screen.getByRole('link', { name: /Abrir Gmail/ });
    expect(enlaceGmail).toHaveAttribute('href', 'https://mail.google.com/');
    expect(screen.getByRole('button', { name: 'Corregirlo' })).toBeInTheDocument();
  });

  it('D-151: "Corregirlo" recarga, borra cuenta sin verificar y vuelve a /registro con el nombre y sin contraseña', async () => {
    const { usuario, enrutador } = await llegarAVerificar([], {
      correo: 'mal@correo.com',
      uid: 'uid-corregir-1',
      desdeRegistro: true,
    });
    usuario.emailVerified = false;

    fireEvent.click(screen.getByRole('button', { name: 'Corregirlo' }));

    await screen.findByRole('heading', { name: 'Crea tu cuenta' });
    expect(rutaActual(enrutador)).toBe('/registro');
    expect(usuario.reload).toHaveBeenCalledTimes(1);
    expect(deleteUser).toHaveBeenCalledWith(usuario);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
  });

  it('D-151: "Corregirlo" cuando ya está verificado NO borra la cuenta y entra', async () => {
    const { usuario, enrutador } = await llegarAVerificar([[true]], {
      correo: 'ya@correo.com',
      uid: 'uid-corregir-verif',
      desdeRegistro: true,
    });
    usuario.reload.mockImplementationOnce(async () => {
      usuario.emailVerified = true;
    });

    fireEvent.click(screen.getByRole('button', { name: 'Corregirlo' }));

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(deleteUser).not.toHaveBeenCalled();
  });

  it('D-151 (ajuste 3): si reload() falla al corregir correo, no borra nada y muestra el error', async () => {
    const { usuario, enrutador } = await llegarAVerificar([], {
      correo: 'red@correo.com',
      uid: 'uid-corregir-reload',
      desdeRegistro: true,
    });
    usuario.reload.mockRejectedValueOnce(new ErrorFirebaseFalso('auth/network-request-failed'));

    fireEvent.click(screen.getByRole('button', { name: 'Corregirlo' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay conexión. Revisa tu internet e intenta de nuevo.',
    );
    expect(deleteUser).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(rutaActual(enrutador)).toBe('/verificar-correo');
  });

  it('D-151 (ajuste 2): aviso por BroadcastChannel comprueba al instante en segundo plano y responde sesion_lista', async () => {
    const { usuario, enrutador } = await llegarAVerificar([[true]], {
      uid: 'uid-canal-1',
      desdeRegistro: true,
    });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });

    const respuestas: unknown[] = [];
    const canalPrueba = new BroadcastChannel(CANAL_VERIFICACION_CORREO);
    canalPrueba.onmessage = (evento) => respuestas.push(evento.data);

    try {
      act(() => {
        canalPrueba.postMessage({ tipo: 'correo_verificado' });
      });

      await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
      expect(rutaActual(enrutador)).toBe('/resumen');
      expect(usuario.reload).toHaveBeenCalledTimes(1);
      await waitFor(() =>
        expect(respuestas).toContainEqual({ tipo: 'sesion_lista', origen: 'registro' }),
      );
    } finally {
      canalPrueba.close();
    }
  });

  it('D-151 (ajuste 2): si el aviso llega durante una comprobación en curso, encola otra y no se pierde', async () => {
    let soltarPrimero: () => void = () => undefined;
    const usuario = crearUsuarioFalso({
      uid: 'uid-encolado',
      correo: 'ana@correo.com',
      tokens: ['token-sin-verificar', 'token-sin-verificar', 'token-verificado'],
      emailVerified: false,
    });
    firebaseFalso.entregar(usuario);
    const api = crearApiFalsa();
    api.responder(
      'POST /autenticacion/panel/firebase',
      () => errorApi('CORREO_NO_VERIFICADO', 403),
      async () => {
        await new Promise<void>((resolver) => {
          soltarPrimero = resolver;
        });
        return errorApi('CORREO_NO_VERIFICADO', 403);
      },
      canjeCorrecto(true),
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

    // Inicia comprobación manual que queda en vuelo.
    fireEvent.click(screen.getByRole('button', { name: 'Ya verifiqué' }));
    await waitFor(() =>
      expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(2),
    );

    // Llega el aviso de /accion-cuenta MIENTRAS esa comprobación sigue en curso.
    const canalPrueba = new BroadcastChannel(CANAL_VERIFICACION_CORREO);
    try {
      act(() => {
        canalPrueba.postMessage({ tipo: 'correo_verificado' });
      });
      await new Promise((resolver) => setTimeout(resolver, 20));

      // Termina la primera comprobación (aún sin verificar): debe disparar automáticamente la segunda.
      act(() => {
        soltarPrimero();
      });

      await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
      expect(rutaActual(enrutador)).toBe('/resumen');
      expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(3);
    } finally {
      canalPrueba.close();
    }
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
    const { api, usuario, enrutador } = await llegarAVerificar([[true]]);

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
    const { usuario, enrutador } = await llegarAVerificar([[true]]);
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
    try {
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
    } finally {
      ahora.mockRestore();
    }
  });
});
