// E4D.BQ (D-154, T10.353): nombre legible del dispositivo y sección «Sesiones abiertas» en /perfil.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { SesionAbierta } from '@/api/contrato';
import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { crearUsuarioFalso, signInWithEmailAndPassword } from '@/pruebas/firebase-falso';
import { renderizarPanel } from '@/pruebas/renderizar';
import { etiquetaDispositivo, nombreDispositivoDesde } from '@/utilidades/dispositivo';

const propietario = perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]);
const AHORA = Date.now();
const HORA = 60 * 60 * 1000;
const SESION_ACTUAL: SesionAbierta = {
  sesionId: '11111111-1111-4111-8111-111111111111',
  cliente: 'PANEL',
  dispositivo: 'Chrome en Linux',
  iniciadaEn: new Date(AHORA - 5 * HORA).toISOString(),
  ultimoUsoEn: new Date(AHORA - 60_000).toISOString(),
  esActual: true,
};
const SESION_ANTIGUA_PANEL: SesionAbierta = {
  sesionId: '22222222-2222-4222-8222-222222222222',
  cliente: 'PANEL',
  dispositivo: 'panel web',
  iniciadaEn: new Date(AHORA - 48 * HORA).toISOString(),
  ultimoUsoEn: new Date(AHORA - 3 * HORA).toISOString(),
  esActual: false,
};
const SESION_APP: SesionAbierta = {
  sesionId: '33333333-3333-4333-8333-333333333333',
  cliente: 'APP',
  dispositivo: 'Android · Pixel',
  iniciadaEn: new Date(AHORA - 72 * HORA).toISOString(),
  ultimoUsoEn: new Date(AHORA - 26 * HORA).toISOString(),
  esActual: false,
};

describe('T10.353 (D-154): nombre del dispositivo', () => {
  it('calcula solo navegador y sistema sin versión ni user agent completo, y usa respaldos seguros', () => {
    expect(
      nombreDispositivoDesde({
        userAgent:
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      }),
    ).toBe('Chrome en Linux');
    expect(
      nombreDispositivoDesde({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      }),
    ).toBe('Safari en iPhone');
    expect(
      nombreDispositivoDesde({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0',
      }),
    ).toBe('Firefox en Windows');
    expect(
      nombreDispositivoDesde({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
      }),
    ).toBe('Edge en macOS');
    expect(nombreDispositivoDesde({ userAgent: 'BotRaro/9.9' })).toBe('Navegador en computadora');
    expect(nombreDispositivoDesde({ userAgent: 'BotRaro/9.9', esMovilPorPista: true })).toBe(
      'Navegador en teléfono',
    );
    expect(etiquetaDispositivo('panel web', 'PANEL')).toBe('Panel web');
    expect(etiquetaDispositivo(null, 'PANEL')).toBe('Panel web');
    expect(etiquetaDispositivo(null, 'APP')).toBe('App de Barlis');
  });
});

describe('T10.353 (D-154): sección «Sesiones abiertas» en /perfil', () => {
  it('muestra sesiones entre contraseña y eliminar cuenta, cierra una con confirmación y recarga la lista, y cierra demás con reautenticación', async () => {
    const api = conSesionGuardada(propietario);
    let sesionesActivas = [SESION_ACTUAL, SESION_ANTIGUA_PANEL, SESION_APP];
    api.responder('GET /usuarios/yo/sesiones', () => json({ datos: sesionesActivas }));
    api.responder(`DELETE /usuarios/yo/sesiones/${SESION_ANTIGUA_PANEL.sesionId}`, () => {
      sesionesActivas = [SESION_ACTUAL, SESION_APP];
      return new Response(null, { status: 204 });
    });
    api.responder('POST /usuarios/yo/sesiones/cerrar-otras', () => {
      sesionesActivas = [SESION_ACTUAL];
      return new Response(null, { status: 204 });
    });

    renderizarPanel('/perfil');
    expect(await screen.findByText('Chrome en Linux')).toBeInTheDocument();
    expect(screen.getByText('Este dispositivo')).toBeInTheDocument();
    expect(screen.getByText('Panel web')).toBeInTheDocument();
    expect(screen.getByText('Android · Pixel')).toBeInTheDocument();

    // Posición: entre Cambiar contraseña y Eliminar cuenta.
    const tituloClave = screen.getByRole('heading', { name: 'Cambiar contraseña' });
    const tituloSesiones = screen.getByRole('heading', { name: 'Sesiones abiertas' });
    const tituloEliminar = screen.getByRole('heading', { name: 'Eliminar cuenta' });
    expect(
      Boolean(
        tituloClave.compareDocumentPosition(tituloSesiones) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        tituloSesiones.compareDocumentPosition(tituloEliminar) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    // Cerrar una sola sesión pide confirmación (sin contraseña) y recarga la lista.
    const botonesCerrar = screen.getAllByRole('button', { name: 'Cerrar' });
    expect(botonesCerrar).toHaveLength(2);
    fireEvent.click(botonesCerrar[0]!);
    expect(await screen.findByText('¿Cerrar esta sesión?')).toBeInTheDocument();
    expect(screen.queryByLabelText('Confirma con tu contraseña')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => {
      expect(screen.queryByText('Panel web')).not.toBeInTheDocument();
    });
    expect(
      api.solicitudes(`DELETE /usuarios/yo/sesiones/${SESION_ANTIGUA_PANEL.sesionId}`),
    ).toHaveLength(1);

    // «Cerrar en los demás dispositivos» abre DialogoReautenticacion y llama a cerrar-otras.
    signInWithEmailAndPassword.mockResolvedValueOnce({
      user: crearUsuarioFalso({ tokens: ['tok-otras'] }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar en los demás dispositivos' }));
    fireEvent.change(await screen.findByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveBuena1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y cerrar otras sesiones' }));

    await waitFor(() => {
      expect(
        screen.getByText('Solo tienes esta sesión abierta en este momento.'),
      ).toBeInTheDocument();
    });
    expect(api.solicitudes('POST /usuarios/yo/sesiones/cerrar-otras')[0]?.cuerpo).toEqual({
      idToken: 'tok-otras',
    });
  });

  it('ajuste 6: si un token viejo no trae sid (ninguna esActual), no marca Este dispositivo ni ofrece cerrar ninguna', async () => {
    const api = conSesionGuardada(propietario);
    api.responder('GET /usuarios/yo/sesiones', () =>
      json({
        datos: [
          { ...SESION_ACTUAL, esActual: false },
          { ...SESION_APP, esActual: false },
        ],
      }),
    );

    renderizarPanel('/perfil');
    expect(await screen.findByText('Chrome en Linux')).toBeInTheDocument();
    expect(screen.queryByText('Este dispositivo')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cerrar en los demás dispositivos' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Para cerrar sesiones desde aquí, renueva tu sesión o vuelve a iniciar sesión.',
      ),
    ).toBeInTheDocument();
  });

  it('muestra error con Reintentar si falla la carga de sesiones y se recupera al reintentar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(
      'GET /usuarios/yo/sesiones',
      () => errorApi('INTERNO', 500),
      () => json({ datos: [SESION_ACTUAL] }),
    );

    renderizarPanel('/perfil');
    expect(await screen.findByText(/No pudimos cargar tus sesiones abiertas/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findByText('Solo tienes esta sesión abierta en este momento.'),
    ).toBeInTheDocument();
  });
});
