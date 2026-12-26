import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { crearClienteConsultas } from '@/api/cliente-consultas';
import {
  conSesionGuardada,
  crearApiFalsa,
  errorApi,
  json,
  perfil,
  usuario,
} from '@/pruebas/api-falsa';
import {
  applyActionCode,
  confirmPasswordReset,
  crearUsuarioFalso,
  firebaseFalso,
  initializeApp,
  signInWithEmailAndPassword,
  signOut,
  verifyPasswordResetCode,
} from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { rutas } from '@/rutas';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { ProveedorSesion } from '@/sesion/proveedor-sesion';
import { CANAL_VERIFICACION_CORREO } from '@/sesion/verificacion-correo';

describe('Acciones de cuenta Firebase en /accion-cuenta (AUT-01, AUT-07, D-40, D-81)', () => {
  it('verifyEmail: aplica applyActionCode con la configuración fija, muestra el mensaje, limpia oobCode de la URL y no guarda ni registra nada', async () => {
    crearApiFalsa();
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const codigoSecreto = 'OOB-SECRETO-VERIFICAR-123';

    const { enrutador } = renderizarPanel(
      `/accion-cuenta?mode=verifyEmail&oobCode=${codigoSecreto}&apiKey=CLAVE-AJENA&continueUrl=https://malicioso.ejemplo`,
    );

    expect(
      await screen.findByText(
        'Vuelve a la pantalla donde creaste tu cuenta; entrarás automáticamente.',
        {},
        { timeout: 3_000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Tu correo quedó verificado.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Barlis' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
    expect(applyActionCode).toHaveBeenCalledTimes(1);
    expect(applyActionCode).toHaveBeenCalledWith(firebaseFalso.auth, codigoSecreto);

    // Nunca usa el apiKey de la URL.
    expect(JSON.stringify(initializeApp.mock.calls)).not.toContain('CLAVE-AJENA');

    // Limpia la query de la URL para no dejar oobCode ni continueUrl en historial.
    await waitFor(() => {
      expect(enrutador.state.location.pathname).toBe('/accion-cuenta');
      expect(enrutador.state.location.search).toBe('');
    });

    // No persiste ni registra oobCode en almacenamiento ni consola.
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).not.toContain(codigoSecreto);
    const salidaConsola = [...log.mock.calls, ...error.mock.calls, ...warn.mock.calls]
      .flat()
      .map(String)
      .join('|');
    expect(salidaConsola).not.toContain(codigoSecreto);
  });

  it('verifyEmail en React StrictMode: llama applyActionCode una sola vez sin quemar el código', async () => {
    crearApiFalsa();
    const cliente = crearClienteConsultas();
    const enrutador = createMemoryRouter(rutas, {
      initialEntries: ['/accion-cuenta?mode=verifyEmail&oobCode=OOB-STRICT-1'],
    });

    render(
      <StrictMode>
        <QueryClientProvider client={cliente}>
          <ProveedorSesion>
            <RouterProvider router={enrutador} />
          </ProveedorSesion>
        </QueryClientProvider>
      </StrictMode>,
    );

    expect(
      await screen.findByText(
        'Vuelve a la pantalla donde creaste tu cuenta; entrarás automáticamente.',
        {},
        { timeout: 3_000 },
      ),
    ).toBeInTheDocument();
    expect(applyActionCode).toHaveBeenCalledTimes(1);
  });

  it('D-151 (ajuste 2): con dos pestañas y origen registro, muestra "Continuar" que restaura sesión y lleva a /registrar-barberia sin pedir contraseña', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-restaurado' } }),
    );
    api.responder('GET /usuarios/yo', () =>
      json({ datos: { ...perfil([]), telefono: null, perfilCompleto: false } }),
    );

    // Simula la pestaña original respondiendo en BroadcastChannel (solo valores fijos).
    const recibidos: unknown[] = [];
    const canalOriginal = new BroadcastChannel(CANAL_VERIFICACION_CORREO);
    canalOriginal.onmessage = (evento) => {
      recibidos.push(evento.data);
      if ((evento.data as { tipo?: string })?.tipo === 'correo_verificado') {
        // La pestaña original ya canjeó y dejó la cookie + indicio en localStorage.
        almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
        canalOriginal.postMessage({ tipo: 'sesion_lista', origen: 'registro' });
      }
    };

    try {
      const { enrutador } = renderizarPanel('/accion-cuenta?mode=verifyEmail&oobCode=OOB-2TABS');

      const botonContinuar = await screen.findByRole('button', { name: 'Continuar' });
      expect(screen.getByRole('heading', { name: 'Correo verificado' })).toBeInTheDocument();
      expect(recibidos).toEqual([{ tipo: 'correo_verificado' }]);

      fireEvent.click(botonContinuar);

      await screen.findByRole('heading', { name: 'Registra tu barbería' });
      expect(rutaActual(enrutador)).toBe('/registrar-barberia');
      expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(1);
    } finally {
      canalOriginal.close();
    }
  });

  it('D-151: sin BroadcastChannel (otro navegador) muestra el mensaje de respaldo de inmediato', async () => {
    crearApiFalsa();
    const original = globalThis.BroadcastChannel;
    vi.stubGlobal('BroadcastChannel', undefined);
    try {
      renderizarPanel('/accion-cuenta?mode=verifyEmail&oobCode=OOB-NO-BC');

      expect(
        await screen.findByText(
          'Vuelve a la pantalla donde creaste tu cuenta; entrarás automáticamente.',
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
        'href',
        '/iniciar-sesion',
      );
    } finally {
      vi.stubGlobal('BroadcastChannel', original);
    }
  });

  it.each([
    ['auth/expired-action-code', 'Este enlace ya venció. Pide uno nuevo e intenta de nuevo.'],
    [
      'auth/invalid-action-code',
      'Este enlace ya se usó o no es válido. Pide uno nuevo e intenta de nuevo.',
    ],
  ])(
    'verifyEmail con %s: explica cómo pedir otro y en DEV muestra el código exacto sin oobCode',
    async (codigoError, mensaje) => {
      crearApiFalsa();
      firebaseFalso.fallar('applyActionCode', codigoError);
      const oob = 'OOB-SECRETO-VENCIDO';

      renderizarPanel(`/accion-cuenta?mode=verifyEmail&oobCode=${oob}`);

      expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
      expect(screen.getByText(/Reenviar correo/)).toBeInTheDocument();
      const diagnostico = screen.getByTestId('diagnostico-firebase');
      expect(diagnostico).toHaveTextContent(codigoError);
      expect(diagnostico.textContent).not.toContain(oob);
    },
  );

  it('diagnóstico: con auth/requests-from-referer-blocked muestra el código en DEV y lo oculta en producción', async () => {
    crearApiFalsa();
    firebaseFalso.fallar('applyActionCode', 'auth/requests-from-referer-blocked');

    // En desarrollo (DEV=true por defecto en Vitest) aparece el código para diagnóstico.
    const { unmount } = renderizarPanel('/accion-cuenta?mode=verifyEmail&oobCode=OOB-REF-1');
    expect(await screen.findByTestId('diagnostico-firebase')).toHaveTextContent(
      'auth/requests-from-referer-blocked',
    );
    unmount();

    // En producción (DEV=false) solo muestra el mensaje claro, sin el código interno de Firebase.
    vi.stubEnv('DEV', false);
    renderizarPanel('/accion-cuenta?mode=verifyEmail&oobCode=OOB-REF-2');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos completar la acción. Intenta de nuevo.',
    );
    expect(screen.queryByTestId('diagnostico-firebase')).not.toBeInTheDocument();
  });

  it('resetPassword: verifica el código, valida la nueva contraseña, llama confirmPasswordReset, cierra todas las sesiones y cierra Firebase sin guardar la contraseña (D-149)', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/cerrar-sesiones', () => new Response(null, { status: 204 }));
    const usuarioFb = crearUsuarioFalso({ tokens: ['id-token-reset'] });
    firebaseFalso.entregar(usuarioFb);
    const oob = 'OOB-RESET-123';
    const { enrutador } = renderizarPanel(`/accion-cuenta?mode=resetPassword&oobCode=${oob}`);

    const campoNueva = await screen.findByLabelText('Nueva contraseña');
    const campoConfirmar = screen.getByLabelText('Confirmar contraseña');
    expect(verifyPasswordResetCode).toHaveBeenCalledWith(firebaseFalso.auth, oob);
    await waitFor(() => expect(enrutador.state.location.search).toBe(''));

    // Contraseña sin número ni longitud suficiente.
    fireEvent.change(campoNueva, { target: { value: 'corta' } });
    fireEvent.change(campoConfirmar, { target: { value: 'otra' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));
    expect(
      await screen.findByText('La contraseña debe tener al menos 8 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('Las contraseñas no coinciden')).toBeInTheDocument();
    expect(confirmPasswordReset).not.toHaveBeenCalled();

    // Sin número.
    fireEvent.change(campoNueva, { target: { value: 'SoloLetras' } });
    fireEvent.change(campoConfirmar, { target: { value: 'SoloLetras' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));
    expect(
      await screen.findByText('La contraseña debe tener al menos un número'),
    ).toBeInTheDocument();
    expect(confirmPasswordReset).not.toHaveBeenCalled();

    // Contraseña válida según esquemaClave.
    fireEvent.change(campoNueva, { target: { value: 'Barlis2026' } });
    fireEvent.change(campoConfirmar, { target: { value: 'Barlis2026' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));

    expect(
      await screen.findByText(
        'Tu contraseña quedó actualizada y cerramos tu sesión en los demás dispositivos. Ya puedes iniciar sesión con tu nueva contraseña.',
      ),
    ).toBeInTheDocument();
    expect(confirmPasswordReset).toHaveBeenCalledWith(firebaseFalso.auth, oob, 'Barlis2026');
    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      firebaseFalso.auth,
      'ana@correo.com',
      'Barlis2026',
    );
    expect(usuarioFb.getIdToken).toHaveBeenCalledWith(true);
    expect(signOut).toHaveBeenCalled();
    expect(firebaseFalso.auth.currentUser).toBeNull();
    expect(api.solicitudes('POST /autenticacion/cerrar-sesiones')).toHaveLength(1);
    expect(api.solicitudes('POST /autenticacion/cerrar-sesiones')[0]?.cuerpo).toEqual({
      idToken: 'id-token-reset',
    });
    expect(JSON.stringify(localStorage)).not.toContain('Barlis2026');
    expect(JSON.stringify(sessionStorage)).not.toContain('Barlis2026');
    expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
  });

  it('D-149 (T10.334): si falla cerrar-sesiones tras restablecer, avisa sin mentir y Reintentar repite solo el cierre', async () => {
    const api = crearApiFalsa();
    api.responder(
      'POST /autenticacion/cerrar-sesiones',
      () => errorApi('INTERNO', 500),
      () => new Response(null, { status: 204 }),
    );
    const usuarioFb = crearUsuarioFalso({ tokens: ['id-token-reset-reintento'] });
    firebaseFalso.entregar(usuarioFb);

    renderizarPanel('/accion-cuenta?mode=resetPassword&oobCode=OOB-RESET-FAIL');
    fireEvent.change(await screen.findByLabelText('Nueva contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña quedó actualizada, pero no pudimos cerrar tu sesión en los demás dispositivos.',
    );
    expect(firebaseFalso.auth.currentUser).toBeNull();
    expect(confirmPasswordReset).toHaveBeenCalledTimes(1);
    expect(signInWithEmailAndPassword).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByText(
        'Tu contraseña quedó actualizada y cerramos tu sesión en los demás dispositivos. Ya puedes iniciar sesión con tu nueva contraseña.',
      ),
    ).toBeInTheDocument();
    expect(confirmPasswordReset).toHaveBeenCalledTimes(1);
    expect(signInWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(api.solicitudes('POST /autenticacion/cerrar-sesiones')).toHaveLength(2);
  });

  it('D-149 (retoque): si tras restablecer no se obtiene idToken para reintentar, indica cambiarla otra vez', async () => {
    const api = crearApiFalsa();
    firebaseFalso.fallar('iniciar', 'auth/network-request-failed');

    renderizarPanel('/accion-cuenta?mode=resetPassword&oobCode=OOB-RESET-SIN-TOKEN');
    fireEvent.change(await screen.findByLabelText('Nueva contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña quedó actualizada, pero no pudimos cerrar tu sesión en los demás dispositivos. Para cerrarlas, cambia tu contraseña otra vez.',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(api.solicitudes('POST /autenticacion/cerrar-sesiones')).toHaveLength(0);
  });

  it('D-149 (retoque): si al reintentar cerrar-sesiones llega REAUTENTICACION_REQUERIDA, indica cambiarla otra vez', async () => {
    const api = crearApiFalsa();
    api.responder(
      'POST /autenticacion/cerrar-sesiones',
      () => errorApi('INTERNO', 500),
      () => errorApi('REAUTENTICACION_REQUERIDA', 401),
    );
    const usuarioFb = crearUsuarioFalso({ tokens: ['id-token-vencido'] });
    firebaseFalso.entregar(usuarioFb);

    renderizarPanel('/accion-cuenta?mode=resetPassword&oobCode=OOB-RESET-VENCIDO-REAUTH');
    fireEvent.change(await screen.findByLabelText('Nueva contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña quedó actualizada, pero pasó demasiado tiempo para cerrar las demás sesiones desde aquí. Para cerrarlas, cambia tu contraseña otra vez.',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  it('resetPassword con código vencido o usado: muestra mensaje claro y enlace para pedir otro', async () => {
    crearApiFalsa();
    firebaseFalso.fallar('verifyPasswordResetCode', 'auth/expired-action-code');

    renderizarPanel('/accion-cuenta?mode=resetPassword&oobCode=OOB-VENCIDO');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este enlace ya venció. Pide uno nuevo e intenta de nuevo.',
    );
    expect(screen.getByRole('link', { name: 'Pedir un nuevo enlace' })).toHaveAttribute(
      'href',
      '/recuperar-clave',
    );
    expect(screen.getByTestId('diagnostico-firebase')).toHaveTextContent(
      'auth/expired-action-code',
    );
  });

  it('resetPassword: si confirmPasswordReset falla con auth/invalid-action-code indica cómo pedir otro', async () => {
    crearApiFalsa();
    firebaseFalso.fallar('confirmPasswordReset', 'auth/invalid-action-code');

    renderizarPanel('/accion-cuenta?mode=resetPassword&oobCode=OOB-USADO');
    fireEvent.change(await screen.findByLabelText('Nueva contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), {
      target: { value: 'Barlis2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nueva contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este enlace ya se usó o no es válido. Pide uno nuevo e intenta de nuevo.',
    );
    expect(screen.getByRole('link', { name: 'Pedir un nuevo enlace' })).toHaveAttribute(
      'href',
      '/recuperar-clave',
    );
  });

  it('D-139 verifyAndChangeEmail: aplica el código sin sesión y dice que vuelva a la app', async () => {
    crearApiFalsa();
    renderizarPanel('/accion-cuenta?mode=verifyAndChangeEmail&oobCode=OOB-CAMBIO-1');

    expect(
      await screen.findByText('Tu correo quedó cambiado. Vuelve a Barlis y toca «Ya lo confirmé».'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Confirma tu correo nuevo' })).toBeInTheDocument();
    expect(applyActionCode).toHaveBeenCalledTimes(1);
    expect(applyActionCode).toHaveBeenCalledWith(firebaseFalso.auth, 'OOB-CAMBIO-1');
  });

  it.each(['auth/expired-action-code', 'auth/invalid-action-code'])(
    'D-139 enlace de cambio vencido o usado dos veces (%s): explica cómo pedir otro',
    async (codigo) => {
      crearApiFalsa();
      applyActionCode.mockRejectedValueOnce(Object.assign(new Error(codigo), { code: codigo }));
      renderizarPanel('/accion-cuenta?mode=verifyAndChangeEmail&oobCode=OOB-CAMBIO-2');

      expect(
        await screen.findByText(
          'Para pedir otro, abre Editar perfil en Barlis y toca «Cambiar» junto a tu correo.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    },
  );

  it.each(['recoverEmail', 'modoDesconocido'])(
    'mode=%s: muestra "Este enlace no se puede usar aquí" con enlace a iniciar sesión y sin llamar a Firebase',
    async (modo) => {
      crearApiFalsa();

      renderizarPanel(`/accion-cuenta?mode=${modo}&oobCode=OOB-CUALQUIERA`);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Este enlace no se puede usar aquí',
      );
      expect(screen.getByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute(
        'href',
        '/iniciar-sesion',
      );
      expect(applyActionCode).not.toHaveBeenCalled();
      expect(verifyPasswordResetCode).not.toHaveBeenCalled();
      expect(confirmPasswordReset).not.toHaveBeenCalled();
    },
  );

  it('sin oobCode: muestra enlace incompleto y no llama a Firebase', async () => {
    crearApiFalsa();

    renderizarPanel('/accion-cuenta?mode=verifyEmail');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Este enlace está incompleto o no es válido.',
    );
    expect(screen.getByText(/Reenviar correo/)).toBeInTheDocument();
    expect(applyActionCode).not.toHaveBeenCalled();
  });

  it('es ruta pública: funciona incluso cuando ya hay una sesión guardada en el panel', async () => {
    conSesionGuardada(perfil(['PROPIETARIO']));

    const { enrutador } = renderizarPanel('/accion-cuenta?mode=verifyEmail&oobCode=OOB-PUBLICA');

    expect(await screen.findByText('Tu correo quedó verificado.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/accion-cuenta');
    await act(async () => undefined);
  });
});
