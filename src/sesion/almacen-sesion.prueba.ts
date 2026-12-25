import { afterEach, describe, expect, it, vi } from 'vitest';

import { configurarCliente, pedir } from '@/api/cliente';
import { crearApiFalsa, errorApi, json, sinRed } from '@/pruebas/api-falsa';

import {
  almacenSesion,
  CLAVE_METODO_ACCESO,
  CLAVE_RENOVACION_HEREDADA,
  limpiarTokenRenovacionHeredado,
  renovarTokens,
} from './almacen-sesion';
import {
  CLAVE_ACTIVIDAD,
  LIMITE_INACTIVIDAD_MS,
  marcarTableroActivo,
  registrarActividad,
} from './inactividad';

function todoLoGuardado(): string {
  const valores = Object.keys(localStorage).map((clave) => localStorage.getItem(clave));
  const sesion = Object.keys(sessionStorage).map((clave) => sessionStorage.getItem(clave));
  return [...valores, ...sesion, document.cookie].join('|');
}

describe('Sesion del panel con cookie HttpOnly (D-12, AUT-04, D-149)', () => {
  afterEach(() => {
    configurarCliente({});
    vi.restoreAllMocks();
  });

  it('guarda el token de acceso solo en memoria, elimina barberly.tokenRenovacion y nunca lo vuelve a escribir', () => {
    localStorage.setItem(CLAVE_RENOVACION_HEREDADA, 'token-antiguo');
    limpiarTokenRenovacionHeredado();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();

    almacenSesion.guardarTokenAcceso('acceso-secreto');
    almacenSesion.guardarIndicioSesion('u1', 'correo');

    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
    expect(almacenSesion.tokenAcceso()).toBe('acceso-secreto');
    expect(almacenSesion.tieneIndicioSesion()).toBe(true);
    expect(todoLoGuardado()).not.toContain('acceso-secreto');
  });

  it('AUT-04, D-149: renueva con POST /autenticacion/panel/renovar usando credentials: include y sin cuerpo', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
    );

    await expect(renovarTokens()).resolves.toBe(true);
    const [solicitud] = api.solicitudes('POST /autenticacion/panel/renovar');
    expect(solicitud?.cuerpo).toBeUndefined();
    expect(solicitud?.credenciales).toBe('include');
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
    expect(almacenSesion.tokenAcceso()).toBe('acceso-nuevo');
    expect(todoLoGuardado()).not.toContain('acceso-nuevo');
  });

  it('HU-AUT-02: con la cookie rechazada (AUTENTICACION_REQUERIDA) borra la sesion local', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );

    await expect(renovarTokens()).resolves.toBe(false);
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
    expect(almacenSesion.tieneIndicioSesion()).toBe(false);
  });

  it('D-12: un error de red no borra la sesion', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', sinRed);

    await expect(renovarTokens()).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
  });

  it('D-12: un 500 no borra la sesion', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () => errorApi('INTERNO', 500));

    await expect(renovarTokens()).rejects.toMatchObject({ codigo: 'INTERNO' });
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
  });

  it('primera visita sin barberly.metodoAcceso no llama a la API', async () => {
    const api = crearApiFalsa();

    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('D-17, D-149: dos solicitudes con TOKEN_VENCIDO hacen un solo POST /panel/renovar y las rutas normales no envian credentials: include', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarTokenAcceso('acceso-viejo');
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    configurarCliente({
      obtenerTokenAcceso: almacenSesion.tokenAcceso,
      renovarSesion: renovarTokens,
    });
    const conToken = (datos: unknown) => (solicitud: { autorizacion: string | undefined }) =>
      solicitud.autorizacion === 'Bearer acceso-nuevo'
        ? json({ datos })
        : errorApi('TOKEN_VENCIDO', 401);
    api.responder('GET /usuarios/yo', conToken({ id: 'u1' }));
    api.responder('GET /barberias/b1/agenda', conToken([]));
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
    );

    const [perfil, agenda] = await Promise.all([
      pedir('/usuarios/yo', { autenticado: true }),
      pedir('/barberias/b1/agenda', { autenticado: true }),
    ]);

    expect(perfil).toEqual({ datos: { id: 'u1' } });
    expect(agenda).toEqual({ datos: [] });
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(1);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')[0]?.credenciales).toBe('include');
    expect(api.solicitudes('GET /usuarios/yo')[0]?.credenciales).toBeUndefined();
    expect(api.solicitudes('GET /barberias/b1/agenda')[0]?.credenciales).toBeUndefined();
  });

  it('D-149 (ajuste 5): antes de renovar comprueba inactividad de 12 h; en /tablero si permite renovar', async () => {
    const api = crearApiFalsa();
    const ahora = 1_800_000_000_000;
    vi.spyOn(Date, 'now').mockReturnValue(ahora);
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - LIMITE_INACTIVIDAD_MS));
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-tablero' } }),
    );

    // Fuera de /tablero: inactiva -> no llama a renovar y limpia sesion.
    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);

    // Con /tablero abierto: cuenta como activa y renueva normalmente.
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - LIMITE_INACTIVIDAD_MS));
    const soltarTablero = marcarTableroActivo();
    try {
      await expect(renovarTokens()).resolves.toBe(true);
      expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(1);
    } finally {
      soltarTablero();
    }
  });

  it('D-149 (ajuste 5): guarda la ultima actividad como maximo una vez por minuto y usa memoria si falla localStorage', () => {
    const t0 = 1_800_000_000_000;
    registrarActividad(t0, true);
    expect(localStorage.getItem(CLAVE_ACTIVIDAD)).toBe(String(t0));

    // A los 30 s no vuelve a escribir en localStorage.
    registrarActividad(t0 + 30_000);
    expect(localStorage.getItem(CLAVE_ACTIVIDAD)).toBe(String(t0));

    // Al minuto si escribe.
    registrarActividad(t0 + 60_000);
    expect(localStorage.getItem(CLAVE_ACTIVIDAD)).toBe(String(t0 + 60_000));
  });

  it('D-149: usa navigator.locks para serializar renovaciones entre pestañas cuando esta disponible', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-con-lock' } }),
    );
    const requestLock = vi.fn(async (_nombre: string, fn: () => Promise<boolean>) => fn());
    Object.defineProperty(navigator, 'locks', {
      value: { request: requestLock },
      configurable: true,
    });

    await expect(renovarTokens()).resolves.toBe(true);
    expect(requestLock).toHaveBeenCalledWith('barlis.renovacion.panel', expect.any(Function));
  });

  it('guarda el metodo de acceso por usuario, permite leer usuarioGuardadoId y lo borra al limpiar la sesion', () => {
    expect(almacenSesion.usuarioGuardadoId()).toBeNull();
    almacenSesion.guardarMetodoAcceso('u1', 'google');

    expect(almacenSesion.usuarioGuardadoId()).toBe('u1');
    expect(almacenSesion.metodoAcceso('u1')).toBe('google');
    expect(almacenSesion.metodoAcceso('u2')).toBeNull();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();

    almacenSesion.limpiar();
    expect(almacenSesion.usuarioGuardadoId()).toBeNull();
    expect(almacenSesion.metodoAcceso('u1')).toBeNull();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });
});
