import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  canjeCorrecto,
  crearApiFalsa,
  errorApi,
  json,
  perfil,
  sinRed,
  usuario,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

import { almacenBarberiaActiva } from './almacen-barberia-activa';
import {
  almacenSesion,
  CLAVE_CIERRE_PENDIENTE,
  CLAVE_METODO_ACCESO,
  CLAVE_RENOVACION_HEREDADA,
} from './almacen-sesion';
import { CLAVE_ACTIVIDAD, LIMITE_INACTIVIDAD_MS } from './inactividad';
import { PLAZO_CIERRE_MS } from './proveedor-sesion';

// Panel abierto con indicio de sesion guardado que la API acepta via cookie HttpOnly (D-149).
function conSesionGuardada(roles: ('PROPIETARIO' | 'BARBERO')[]) {
  const api = crearApiFalsa();
  almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
  api.responder('POST /autenticacion/panel/renovar', () =>
    json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
  );
  api.responder('GET /usuarios/yo', () => json({ datos: perfil(roles) }));
  return api;
}

describe('Proteccion de rutas y sesion al abrir el panel (HU-AUT-02, AUT-08, D-12, D-149)', () => {
  it('primera visita sin indicio: / lleva a /iniciar-sesion sin llamar a la API y borra token antiguo de localStorage', async () => {
    const api = crearApiFalsa();
    localStorage.setItem(CLAVE_RENOVACION_HEREDADA, 'token-heredado-viejo');
    const { enrutador } = renderizarPanel('/');

    expect(await screen.findByRole('heading', { name: 'Hola de nuevo' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(api.fetch).not.toHaveBeenCalled();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
  });

  it('HU-AUT-02, D-149: con una sesion vigente, al reabrir renueva con cookie, pide /usuarios/yo y sigue dentro', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    const { enrutador } = renderizarPanel('/');

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(1);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')[0]?.credenciales).toBe('include');
    expect(api.solicitudes('GET /usuarios/yo')[0]?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(api.solicitudes('GET /usuarios/yo')[0]?.credenciales).toBeUndefined();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
    expect(JSON.stringify({ ...localStorage })).not.toContain('acceso-nuevo');
  });

  it('HU-AUT-02: con la cookie revocada pide iniciar sesion y borra el indicio local', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    const { enrutador } = renderizarPanel('/');

    expect(await screen.findByRole('heading', { name: 'Hola de nuevo' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });

  it('D-12: un error de red al abrir no borra la sesion y deja reintentar', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder('POST /autenticacion/panel/renovar', sinRed, () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
    );
    renderizarPanel('/');

    expect(
      await screen.findByText('No hay conexión. Revisa tu internet e intenta de nuevo.'),
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
  });

  it('AUT-03: desde el error al abrir se puede cerrar la sesion', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder('POST /autenticacion/panel/renovar', sinRed);
    api.responder('POST /autenticacion/panel/cerrar-sesion', sinRed);
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });

  it('D-12: un 500 al abrir no borra la sesion', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder('POST /autenticacion/panel/renovar', () => errorApi('INTERNO', 500));
    renderizarPanel('/');

    expect(
      await screen.findByText('Algo salió mal de nuestro lado. Intenta de nuevo.'),
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
  });

  it('D-12: un error de red en /usuarios/yo no borra la sesion', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder('GET /usuarios/yo', sinRed);
    renderizarPanel('/');

    expect(
      await screen.findByText('No hay conexión. Revisa tu internet e intenta de nuevo.'),
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
  });

  it('HU-AUT-02, D-151: un usuario sin membresia PROPIETARIO ve las dos opciones en /sin-acceso y no llega a /', async () => {
    conSesionGuardada(['BARBERO']);
    const { enrutador } = renderizarPanel('/');

    expect(await screen.findByRole('heading', { name: '¿Cómo usas Barlis?' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
    expect(screen.getByRole('link', { name: /Tengo una barbería/ })).toHaveAttribute(
      'href',
      '/registrar-barberia',
    );
    const botonCliente = screen.getByRole('button', { name: /Soy cliente o barbero/ });
    expect(botonCliente).toBeInTheDocument();
    expect(screen.queryByTestId('panel-app-barlis')).not.toBeInTheDocument();
    fireEvent.click(botonCliente);
    expect(screen.getByTestId('panel-app-barlis')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Descargar en Google Play/ })).toHaveAttribute(
      'href',
      'https://play.google.com/store/apps/details?id=app.barlis',
    );
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Hola/ })).not.toBeInTheDocument();
  });

  it('un propietario que abre /sin-acceso entra a /', async () => {
    conSesionGuardada(['PROPIETARIO']);
    const { enrutador } = renderizarPanel('/sin-acceso');

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('sin sesion, /sin-acceso lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/sin-acceso');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });

  it('con sesion, /iniciar-sesion entra a /', async () => {
    conSesionGuardada(['PROPIETARIO']);
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('D-05: si /usuarios/yo responde AUTENTICACION_REQUERIDA, borra la sesion y pide iniciarla', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder('GET /usuarios/yo', () => errorApi('AUTENTICACION_REQUERIDA', 401));
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });
});

describe('Cerrar sesion con cookie HttpOnly (AUT-03, D-149)', () => {
  it('llama a POST /autenticacion/panel/cerrar-sesion con credentials: include, borra la sesion y vuelve a /iniciar-sesion', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    const [cierre] = api.solicitudes('POST /autenticacion/panel/cerrar-sesion');
    expect(cierre?.cuerpo).toBeUndefined();
    expect(cierre?.credenciales).toBe('include');
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });

  it('borra la sesion local aunque falle la red', async () => {
    const api = conSesionGuardada(['BARBERO']);
    api.responder('POST /autenticacion/panel/cerrar-sesion', sinRed);
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => expect(rutaActual(enrutador)).toBe('/iniciar-sesion'));
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });

  it('si la API no responde, borra la sesion local al vencer el plazo', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder('POST /autenticacion/panel/cerrar-sesion', () => new Promise<Response>(() => {}));
    const { enrutador } = renderizarPanel('/');
    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    const boton = await screen.findByRole('button', { name: 'Cerrar sesión' });

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      fireEvent.click(boton);
      await vi.advanceTimersByTimeAsync(PLAZO_CIERRE_MS - 1);
      expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
      await vi.advanceTimersByTimeAsync(1);
    } finally {
      vi.useRealTimers();
    }

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });
});

describe('Inactividad 12 h, /tablero y dos pestañas (D-149, T10.333)', () => {
  const BARBERIA_ID = '6f1c2a40-0000-4000-8000-000000000200';

  it('cierra la sesion al volver a la pestaña tras 12 h sin actividad real (ajuste 5)', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/');
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });

    const futuro = Date.now() + LIMITE_INACTIVIDAD_MS + 1_000;
    const espiaAhora = vi.spyOn(Date, 'now').mockReturnValue(futuro);
    try {
      act(() => {
        window.dispatchEvent(new Event('focus'));
      });
      await screen.findByRole('heading', { name: 'Hola de nuevo' });
      expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
      expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();
      expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);
    } finally {
      espiaAhora.mockRestore();
    }
  });

  it('en /tablero no cierra por inactividad tras 12 h (sigue activo hasta los 7 dias del servidor)', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(`GET /barberias/${BARBERIA_ID}`, () =>
      json({ datos: { id: BARBERIA_ID, nombre: 'Corte Fino', zonaHoraria: 'America/Guayaquil' } }),
    );
    api.responder(`GET /barberias/${BARBERIA_ID}/personal`, () => json({ datos: [] }));
    api.responder(`GET /barberias/${BARBERIA_ID}/agenda`, () => json({ datos: { dias: [] } }));
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/tablero');
    await screen.findByTestId('tablero-tv');

    const futuro = Date.now() + LIMITE_INACTIVIDAD_MS + 5_000;
    const espiaAhora = vi.spyOn(Date, 'now').mockReturnValue(futuro);
    try {
      act(() => {
        window.dispatchEvent(new Event('focus'));
      });
      expect(rutaActual(enrutador)).toBe('/tablero');
      expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(0);
      expect(localStorage.getItem(CLAVE_ACTIVIDAD)).not.toBeNull();
    } finally {
      espiaAhora.mockRestore();
    }
  });

  it('si otra pestaña cierra sesion (BroadcastChannel o evento storage), esta pestaña tambien sale sin aviso', async () => {
    conSesionGuardada(['PROPIETARIO']);
    const { enrutador } = renderizarPanel('/');
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: CLAVE_METODO_ACCESO, newValue: null }),
      );
    });

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();
  });
});

describe('Sesión terminada y regreso (D-147, T10.330)', () => {
  const BARBERIA_ID = '6f1c2a40-0000-4000-8000-000000000200';

  async function entrarConCorreoEnPantalla() {
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@correo.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  }

  it('abrir sin indicio lleva a /iniciar-sesion sin mensaje de sesión cerrada', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();
  });

  it('abrir con cookie rechazada e id conocido muestra el aviso y regresa a la página al entrar la misma persona', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
    api.responder(`GET /barberias/${BARBERIA_ID}/servicios`, () => json({ datos: [] }));
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(enrutador.state.location.search).toBe('');
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();

    await entrarConCorreoEnPantalla();

    await waitFor(() => expect(rutaActual(enrutador)).toBe('/servicios'));
  });

  it('abrir con cookie rechazada y sin id conocido muestra el aviso y va a / al entrar', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarIndicioSesion(null, null);
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();

    await entrarConCorreoEnPantalla();

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('sesión perdida durante el uso muestra aviso y regresa si entra la misma persona', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(
      `GET /barberias/${BARBERIA_ID}/servicios`,
      () => errorApi('AUTENTICACION_REQUERIDA', 401),
      () => json({ datos: [] }),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();

    await entrarConCorreoEnPantalla();

    await waitFor(() => expect(rutaActual(enrutador)).toBe('/servicios'));
  });

  it('en /servicios, si todas las consultas fallan a la vez con TOKEN_VENCIDO y renovación rechazada, vuelve a /servicios', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(
      'POST /autenticacion/panel/renovar',
      () => json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
      () => errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    const consultasServicios: [string, unknown][] = [
      [`GET /barberias/${BARBERIA_ID}/servicios`, { datos: [] }],
      [`GET /barberias/${BARBERIA_ID}/configuracion`, { datos: { pasos: [], publicada: true } }],
      [`GET /barberias/${BARBERIA_ID}/bloqueos`, { datos: [], meta: { total: 0 } }],
      [`GET /barberias/${BARBERIA_ID}/notificaciones`, { datos: [], meta: { noLeidas: 0 } }],
      [`GET /barberias/${BARBERIA_ID}/suscripcion`, { datos: null }],
    ];
    for (const [ruta, exito] of consultasServicios) {
      api.responder(
        ruta,
        () => errorApi('TOKEN_VENCIDO', 401),
        () => json(exito),
      );
    }
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();
    const totalConFallo = consultasServicios.reduce(
      (suma, [ruta]) => suma + api.solicitudes(ruta).length,
      0,
    );
    expect(totalConFallo).toBeGreaterThanOrEqual(2);

    await entrarConCorreoEnPantalla();

    await waitFor(() => expect(rutaActual(enrutador)).toBe('/servicios'));
  });

  it('en /servicios, si todas las consultas fallan a la vez con AUTENTICACION_REQUERIDA, vuelve a /servicios', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    const consultasServicios: [string, unknown][] = [
      [`GET /barberias/${BARBERIA_ID}/servicios`, { datos: [] }],
      [`GET /barberias/${BARBERIA_ID}/configuracion`, { datos: { pasos: [], publicada: true } }],
      [`GET /barberias/${BARBERIA_ID}/bloqueos`, { datos: [], meta: { total: 0 } }],
      [`GET /barberias/${BARBERIA_ID}/notificaciones`, { datos: [], meta: { noLeidas: 0 } }],
      [`GET /barberias/${BARBERIA_ID}/suscripcion`, { datos: null }],
    ];
    for (const [ruta, exito] of consultasServicios) {
      api.responder(
        ruta,
        () => errorApi('AUTENTICACION_REQUERIDA', 401),
        () => json(exito),
      );
    }
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();
    const totalConFallo = consultasServicios.reduce(
      (suma, [ruta]) => suma + api.solicitudes(ruta).length,
      0,
    );
    expect(totalConFallo).toBeGreaterThanOrEqual(2);

    await entrarConCorreoEnPantalla();

    await waitFor(() => expect(rutaActual(enrutador)).toBe('/servicios'));
  });

  it('si entra otra persona tras perder la sesión, va a / y no a la página anterior', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
    const otroUsuario = {
      ...usuario,
      id: '6f1c2a40-0000-4000-8000-000000000099',
      nombre: 'Luis Vega',
      correo: 'luis@correo.com',
    };
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    api.responder('POST /autenticacion/panel/firebase', () =>
      json({
        datos: {
          usuario: {
            ...otroUsuario,
            urlFoto: null,
            perfilCompleto: true,
            terminosVigentes: true,
            versionTerminosVigente: '2026-12',
          },
          tokenAcceso: 'acceso-otro',
        },
      }),
    );
    api.responder('GET /usuarios/yo', () =>
      json({ datos: { ...perfil(['PROPIETARIO']), ...otroUsuario } }),
    );
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();

    await entrarConCorreoEnPantalla();

    expect(await screen.findByRole('heading', { name: 'Hola, Luis Vega' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('perfil incompleto mantiene prioridad sobre un destino pendiente', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto(false));
    api.responder('GET /usuarios/yo', () =>
      json({ datos: { ...perfil(['PROPIETARIO']), telefono: null, perfilCompleto: false } }),
    );
    const { enrutador } = renderizarPanel('/servicios');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();

    await entrarConCorreoEnPantalla();

    expect(await screen.findByRole('heading', { name: 'Completa tu perfil' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
  });

  it('cierre manual no muestra mensaje ni recuerda la página anterior', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(`GET /barberias/${BARBERIA_ID}/servicios`, () => json({ datos: [] }));
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    const { enrutador } = renderizarPanel('/servicios');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();

    await entrarConCorreoEnPantalla();
    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('un 401 durante el cierre manual no muestra mensaje ni guarda regreso', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(`GET /barberias/${BARBERIA_ID}/servicios`, () => json({ datos: [] }));
    api.responder('POST /autenticacion/panel/cerrar-sesion', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    const { enrutador } = renderizarPanel('/servicios');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();

    await entrarConCorreoEnPantalla();
    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('ignora parámetros de URL en /iniciar-sesion (el destino sale solo del estado del router)', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
    const { enrutador } = renderizarPanel('/iniciar-sesion?desde=/servicios&next=/equipo');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();

    await entrarConCorreoEnPantalla();
    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });
});

describe('Cierre pendiente y cambio de persona entre pestañas (D-149, retoque)', () => {
  const BARBERIA_ID = '6f1c2a40-0000-4000-8000-000000000200';
  const AVISO_CIERRE_PENDIENTE =
    'Sin conexión. Terminaremos de cerrar tu sesión cuando vuelva internet.';

  function entrarConCorreoEnPantalla() {
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'ana@correo.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
  }

  it('cierre sin red deja cierrePendiente con aviso en /iniciar-sesion y reintenta al volver internet (online)', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      sinRed,
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBe('1');
    expect(screen.getByText(AVISO_CIERRE_PENDIENTE)).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBeNull());
    await waitFor(() => expect(screen.queryByText(AVISO_CIERRE_PENDIENTE)).not.toBeInTheDocument());
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(2);
  });

  it('recarga con cierre pendiente nunca renueva aunque exista barberly.metodoAcceso y reintenta al volver a la pestaña', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso(usuario.id, 'correo');
    almacenSesion.marcarCierrePendiente();
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'no-debe-pedirse' } }),
    );
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      sinRed,
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
    expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBe('1');
    expect(screen.getByText(AVISO_CIERRE_PENDIENTE)).toBeInTheDocument();
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBeNull());
    await waitFor(() => expect(screen.queryByText(AVISO_CIERRE_PENDIENTE)).not.toBeInTheDocument());
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(2);
  });

  it('entrar con un cierre pendiente intenta cerrar antes del canje y un reintento atrasado no cierra la sesión nueva', async () => {
    const api = crearApiFalsa();
    const orden: string[] = [];
    let resolverCanje!: (respuesta: Response) => void;
    almacenSesion.marcarCierrePendiente();

    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      // Primer intento al abrir /iniciar-sesion falla (sin red).
      sinRed,
      // Segundo intento dentro del bloqueo justo antes del canje responde 204.
      () => {
        orden.push('cerrar-antes-canje');
        return new Response(null, { status: 204 });
      },
      // Si ocurriera un tercer intento despues del canje, quedaria registrado.
      () => {
        orden.push('cerrar-tardio-prohibido');
        return new Response(null, { status: 204 });
      },
    );
    api.responder('POST /autenticacion/panel/firebase', () => {
      orden.push('canje');
      return new Promise<Response>((resolver) => {
        resolverCanje = resolver;
      });
    });
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));

    const { enrutador } = renderizarPanel('/iniciar-sesion');
    await screen.findByText(AVISO_CIERRE_PENDIENTE);

    entrarConCorreoEnPantalla();
    await waitFor(() => expect(orden).toEqual(['cerrar-antes-canje', 'canje']));

    // Reintento atrasado disparado mientras el canje esta en vuelo.
    act(() => {
      window.dispatchEvent(new Event('online'));
      window.dispatchEvent(new Event('focus'));
    });

    resolverCanje(canjeCorrecto()());

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBeNull();
    expect(orden).toEqual(['cerrar-antes-canje', 'canje']);
  });

  it('inactividad de 12 h sin red guarda cierrePendiente, avisa en /iniciar-sesion y reintenta al volver internet', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      sinRed,
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/');
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });

    const futuro = Date.now() + LIMITE_INACTIVIDAD_MS + 1_000;
    const espiaAhora = vi.spyOn(Date, 'now').mockReturnValue(futuro);
    try {
      act(() => {
        window.dispatchEvent(new Event('focus'));
      });
      await screen.findByRole('heading', { name: 'Hola de nuevo' });
      expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
      expect(screen.getByText('Tu sesión se cerró. Entra de nuevo.')).toBeInTheDocument();
      expect(screen.getByText(AVISO_CIERRE_PENDIENTE)).toBeInTheDocument();
      expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBe('1');

      act(() => {
        window.dispatchEvent(new Event('online'));
      });

      await waitFor(() => expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBeNull());
      await waitFor(() =>
        expect(screen.queryByText(AVISO_CIERRE_PENDIENTE)).not.toBeInTheDocument(),
      );
      expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(2);
    } finally {
      espiaAhora.mockRestore();
    }
  });

  it('si barberly.metodoAcceso cambia a otro usuarioId en otra pestaña, descarta token, caché y barbería activa, y recarga en /', async () => {
    const api = conSesionGuardada(['PROPIETARIO']);
    api.responder(`GET /barberias/${BARBERIA_ID}/servicios`, () => json({ datos: [] }));
    almacenBarberiaActiva.guardar('6f1c2a40-0000-4000-8000-000000000100');
    const recargarEnInicio = vi.fn();

    const { clienteConsultas } = renderizarPanel('/servicios', { recargarEnInicio });
    await waitFor(() =>
      expect(api.solicitudes(`GET /barberias/${BARBERIA_ID}/servicios`)).toHaveLength(1),
    );
    expect(almacenSesion.tokenAcceso()).toBe('acceso-nuevo');
    expect(clienteConsultas.getQueryData(['perfil'])).toBeDefined();
    const limpiarCache = vi.spyOn(clienteConsultas, 'clear');

    // Si cambia pero sigue siendo la misma persona, no recarga.
    const mismoUsuario = JSON.stringify({ usuarioId: usuario.id, metodo: 'google' });
    localStorage.setItem(CLAVE_METODO_ACCESO, mismoUsuario);
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: CLAVE_METODO_ACCESO, newValue: mismoUsuario }),
      );
    });
    expect(recargarEnInicio).not.toHaveBeenCalled();

    // Si entra otra persona en otra pestaña, descarta todo lo de esta y recarga en "/".
    const otraPersona = JSON.stringify({
      usuarioId: '6f1c2a40-0000-4000-8000-000000000099',
      metodo: 'correo',
    });
    localStorage.setItem(CLAVE_METODO_ACCESO, otraPersona);
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: CLAVE_METODO_ACCESO, newValue: otraPersona }),
      );
    });

    expect(recargarEnInicio).toHaveBeenCalledTimes(1);
    expect(limpiarCache).toHaveBeenCalledTimes(1);
    expect(almacenSesion.tokenAcceso()).toBeNull();
    expect(almacenBarberiaActiva.leer()).toBeNull();
    expect(clienteConsultas.getQueryData(['perfil'])).toBeUndefined();
    expect(
      clienteConsultas
        .getQueryCache()
        .getAll()
        .every((consulta) => consulta.state.data === undefined),
    ).toBe(true);
    // Conserva el indicio de la nueva persona en localStorage para que "/" cargue su sesion.
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBe(otraPersona);
  });
});
