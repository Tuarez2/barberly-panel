import { afterEach, describe, expect, it } from 'vitest';

import { configurarCliente, pedir } from '@/api/cliente';
import {
  crearApiFalsa,
  errorApi,
  json,
  RENOVACION_GUARDADA,
  RENOVACION_NUEVA,
  sinRed,
} from '@/pruebas/api-falsa';

import {
  almacenSesion,
  CLAVE_METODO_ACCESO,
  CLAVE_RENOVACION,
  renovarTokens,
} from './almacen-sesion';

function todoLoGuardado(): string {
  const valores = Object.keys(localStorage).map((clave) => localStorage.getItem(clave));
  const sesion = Object.keys(sessionStorage).map((clave) => sessionStorage.getItem(clave));
  return [...valores, ...sesion, document.cookie].join('|');
}

describe('Sesion del panel (D-12, AUT-04)', () => {
  afterEach(() => configurarCliente({}));

  it('guarda el token de renovacion en localStorage y el de acceso solo en memoria', () => {
    almacenSesion.guardar({ tokenAcceso: 'acceso-secreto', tokenRenovacion: RENOVACION_NUEVA });

    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
    expect(almacenSesion.tokenAcceso()).toBe('acceso-secreto');
    expect(todoLoGuardado()).not.toContain('acceso-secreto');
  });

  it('AUT-04: renueva con el token guardado y guarda el rotado', async () => {
    const api = crearApiFalsa();
    localStorage.setItem(CLAVE_RENOVACION, RENOVACION_GUARDADA);
    api.responder('POST /autenticacion/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo', tokenRenovacion: RENOVACION_NUEVA } }),
    );

    await expect(renovarTokens()).resolves.toBe(true);
    expect(api.solicitudes('POST /autenticacion/renovar')[0]?.cuerpo).toEqual({
      tokenRenovacion: RENOVACION_GUARDADA,
    });
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
    expect(almacenSesion.tokenAcceso()).toBe('acceso-nuevo');
    expect(todoLoGuardado()).not.toContain('acceso-nuevo');
  });

  it('HU-AUT-02: con el token revocado (AUTENTICACION_REQUERIDA) borra la sesion local', async () => {
    const api = crearApiFalsa();
    localStorage.setItem(CLAVE_RENOVACION, RENOVACION_GUARDADA);
    api.responder('POST /autenticacion/renovar', () => errorApi('AUTENTICACION_REQUERIDA', 401));

    await expect(renovarTokens()).resolves.toBe(false);
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBeNull();
  });

  it('D-17: si otra pestana roto el token a la vez, no lo borra y reintenta una vez con el nuevo', async () => {
    const api = crearApiFalsa();
    localStorage.setItem(CLAVE_RENOVACION, RENOVACION_GUARDADA);
    const deOtraPestana = 'o'.repeat(43);
    api.responder(
      'POST /autenticacion/renovar',
      () => {
        // La otra pestana gano la renovacion y guardo su token rotado.
        localStorage.setItem(CLAVE_RENOVACION, deOtraPestana);
        return errorApi('AUTENTICACION_REQUERIDA', 401);
      },
      () => json({ datos: { tokenAcceso: 'acceso-nuevo', tokenRenovacion: RENOVACION_NUEVA } }),
    );

    await expect(renovarTokens()).resolves.toBe(true);
    expect(api.solicitudes('POST /autenticacion/renovar').map((s) => s.cuerpo)).toEqual([
      { tokenRenovacion: RENOVACION_GUARDADA },
      { tokenRenovacion: deOtraPestana },
    ]);
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
    expect(almacenSesion.tokenAcceso()).toBe('acceso-nuevo');
  });

  it('D-12: un error de red no borra la sesion', async () => {
    const api = crearApiFalsa();
    localStorage.setItem(CLAVE_RENOVACION, RENOVACION_GUARDADA);
    api.responder('POST /autenticacion/renovar', sinRed);

    await expect(renovarTokens()).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_GUARDADA);
  });

  it('D-12: un 500 no borra la sesion', async () => {
    const api = crearApiFalsa();
    localStorage.setItem(CLAVE_RENOVACION, RENOVACION_GUARDADA);
    api.responder('POST /autenticacion/renovar', () => errorApi('INTERNO', 500));

    await expect(renovarTokens()).rejects.toMatchObject({ codigo: 'INTERNO' });
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_GUARDADA);
  });

  it('sin token guardado no llama a la API', async () => {
    const api = crearApiFalsa();

    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('D-17: dos solicitudes con TOKEN_VENCIDO hacen un solo POST /renovar', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardar({ tokenAcceso: 'acceso-viejo', tokenRenovacion: RENOVACION_GUARDADA });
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
    api.responder('POST /autenticacion/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo', tokenRenovacion: RENOVACION_NUEVA } }),
    );

    const [perfil, agenda] = await Promise.all([
      pedir('/usuarios/yo', { autenticado: true }),
      pedir('/barberias/b1/agenda', { autenticado: true }),
    ]);

    expect(perfil).toEqual({ datos: { id: 'u1' } });
    expect(agenda).toEqual({ datos: [] });
    expect(api.solicitudes('POST /autenticacion/renovar')).toHaveLength(1);
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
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
