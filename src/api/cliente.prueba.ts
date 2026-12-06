import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configurarCliente, ErrorApi, pedir, urlArchivo } from './cliente';

function respuestaJson(cuerpo: unknown, status: number): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('Cliente HTTP (T1.18)', () => {
  const fetchFalso = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubEnv('VITE_URL_API', 'http://api.prueba/');
    vi.stubGlobal('fetch', fetchFalso);
  });

  afterEach(() => {
    fetchFalso.mockReset();
    configurarCliente({});
  });

  it('pide bajo /api/v1 y devuelve el sobre de exito', async () => {
    fetchFalso.mockResolvedValue(respuestaJson({ datos: { ok: true } }, 200));

    await expect(pedir('/salud')).resolves.toEqual({ datos: { ok: true } });
    expect(fetchFalso).toHaveBeenCalledWith(
      'http://api.prueba/api/v1/salud',
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('convierte un error de red en SIN_CONEXION', async () => {
    fetchFalso.mockRejectedValue(new TypeError('Failed to fetch'));

    const error = await pedir('/salud').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({ codigo: 'SIN_CONEXION', http: 0 });
  });

  it('convierte el sobre de error del contrato en ErrorApi', async () => {
    fetchFalso.mockResolvedValue(
      respuestaJson(
        {
          error: {
            codigo: 'DATOS_INVALIDOS',
            mensaje: 'Datos inválidos',
            detalles: [{ campo: 'correo' }],
          },
        },
        422,
      ),
    );

    const error = await pedir('/usuarios/yo', { metodo: 'PATCH', cuerpo: {} }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({
      codigo: 'DATOS_INVALIDOS',
      http: 422,
      message: 'Datos inválidos',
      detalles: [{ campo: 'correo' }],
    });
  });

  it('usa INTERNO si la respuesta de error no trae el sobre', async () => {
    fetchFalso.mockResolvedValue(new Response('<html>', { status: 502 }));

    await expect(pedir('/salud')).rejects.toMatchObject({ codigo: 'INTERNO', http: 502 });
  });

  it('envia el token de acceso y repite una vez tras renovar ante TOKEN_VENCIDO', async () => {
    let token = 'viejo';
    const renovarSesion = vi.fn(async () => {
      token = 'nuevo';
      return true;
    });
    configurarCliente({ obtenerTokenAcceso: () => token, renovarSesion });
    fetchFalso
      .mockResolvedValueOnce(
        respuestaJson({ error: { codigo: 'TOKEN_VENCIDO', mensaje: 'Vencido' } }, 401),
      )
      .mockResolvedValueOnce(respuestaJson({ datos: { id: 'u1' } }, 200));

    await expect(pedir('/usuarios/yo', { autenticado: true })).resolves.toEqual({
      datos: { id: 'u1' },
    });
    expect(renovarSesion).toHaveBeenCalledOnce();
    const cabeceras = fetchFalso.mock.calls.map(
      ([, init]) => (init?.headers as Record<string, string>).Authorization,
    );
    expect(cabeceras).toEqual(['Bearer viejo', 'Bearer nuevo']);
  });

  it('D-17: dos solicitudes con TOKEN_VENCIDO esperan una sola renovacion', async () => {
    let token = 'viejo';
    let terminarRenovacion: (valor: boolean) => void = () => undefined;
    const renovarSesion = vi.fn(
      () =>
        new Promise<boolean>((resolver) => {
          terminarRenovacion = (valor) => {
            token = 'nuevo';
            resolver(valor);
          };
        }),
    );
    configurarCliente({ obtenerTokenAcceso: () => token, renovarSesion });
    fetchFalso.mockImplementation(async (_url, init) => {
      const autorizacion = (init?.headers as Record<string, string>).Authorization;
      return autorizacion === 'Bearer nuevo'
        ? respuestaJson({ datos: { ok: true } }, 200)
        : respuestaJson({ error: { codigo: 'TOKEN_VENCIDO', mensaje: 'Vencido' } }, 401);
    });

    const primera = pedir('/usuarios/yo', { autenticado: true });
    const segunda = pedir('/barberias/b1/agenda', { autenticado: true });
    await vi.waitFor(() => expect(fetchFalso).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(renovarSesion).toHaveBeenCalled());
    terminarRenovacion(true);

    await expect(Promise.all([primera, segunda])).resolves.toHaveLength(2);
    expect(renovarSesion).toHaveBeenCalledOnce();
  });

  it('D-12: si la renovacion se rechaza avisa que la sesion no sirve y no repite', async () => {
    const alSesionInvalida = vi.fn();
    configurarCliente({
      obtenerTokenAcceso: () => 'viejo',
      renovarSesion: async () => false,
      alSesionInvalida,
    });
    fetchFalso.mockResolvedValue(
      respuestaJson({ error: { codigo: 'TOKEN_VENCIDO', mensaje: 'Vencido' } }, 401),
    );

    await expect(pedir('/usuarios/yo', { autenticado: true })).rejects.toMatchObject({
      codigo: 'TOKEN_VENCIDO',
    });
    expect(fetchFalso).toHaveBeenCalledOnce();
    expect(alSesionInvalida).toHaveBeenCalledOnce();
  });

  it('D-12: solo AUTENTICACION_REQUERIDA invalida la sesion; la red o un 500 no', async () => {
    const alSesionInvalida = vi.fn();
    configurarCliente({ obtenerTokenAcceso: () => 't', alSesionInvalida });

    fetchFalso.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(pedir('/usuarios/yo', { autenticado: true })).rejects.toMatchObject({
      codigo: 'SIN_CONEXION',
    });
    fetchFalso.mockResolvedValueOnce(
      respuestaJson({ error: { codigo: 'INTERNO', mensaje: 'Error' } }, 500),
    );
    await expect(pedir('/usuarios/yo', { autenticado: true })).rejects.toMatchObject({
      codigo: 'INTERNO',
    });
    expect(alSesionInvalida).not.toHaveBeenCalled();

    fetchFalso.mockResolvedValueOnce(
      respuestaJson({ error: { codigo: 'AUTENTICACION_REQUERIDA', mensaje: 'No' } }, 401),
    );
    await expect(pedir('/usuarios/yo', { autenticado: true })).rejects.toMatchObject({
      codigo: 'AUTENTICACION_REQUERIDA',
    });
    expect(alSesionInvalida).toHaveBeenCalledOnce();
  });

  it('D-53: TERMINOS_PENDIENTES (403) avisa a alTerminosPendientes sin invalidar la sesion', async () => {
    const alSesionInvalida = vi.fn();
    const alTerminosPendientes = vi.fn();
    configurarCliente({
      obtenerTokenAcceso: () => 't',
      alSesionInvalida,
      alTerminosPendientes,
    });
    fetchFalso.mockResolvedValueOnce(
      respuestaJson({ error: { codigo: 'TERMINOS_PENDIENTES', mensaje: 'Pendiente' } }, 403),
    );

    await expect(
      pedir('/usuarios/yo', { metodo: 'PATCH', autenticado: true }),
    ).rejects.toMatchObject({ codigo: 'TERMINOS_PENDIENTES', http: 403 });
    expect(alTerminosPendientes).toHaveBeenCalledOnce();
    expect(alSesionInvalida).not.toHaveBeenCalled();
  });
});

describe('urlArchivo', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('completa rutas relativas con el origen de VITE_URL_API', () => {
    vi.stubEnv('VITE_URL_API', 'http://localhost:3000/');
    expect(urlArchivo('/api/v1/almacen/barberias/b1/portada.jpg')).toBe(
      'http://localhost:3000/api/v1/almacen/barberias/b1/portada.jpg',
    );
  });

  it('usa solo el origen si VITE_URL_API incluye una ruta', () => {
    vi.stubEnv('VITE_URL_API', 'https://api.barberly.app/api/v1');
    expect(urlArchivo('/api/v1/almacen/citas/c1/ref.jpg?vence=1&firma=abc')).toBe(
      'https://api.barberly.app/api/v1/almacen/citas/c1/ref.jpg?vence=1&firma=abc',
    );
  });

  it('deja pasar URLs absolutas (http/https) y devuelve null para valores vacios de tipo nulo', () => {
    vi.stubEnv('VITE_URL_API', 'http://localhost:3000');
    expect(urlArchivo('https://cdn.barberly.app/portada.jpg')).toBe(
      'https://cdn.barberly.app/portada.jpg',
    );
    expect(urlArchivo('http://api.prueba/foto.jpg')).toBe('http://api.prueba/foto.jpg');
    expect(urlArchivo('//cdn.externo/foto.jpg')).toBe('//cdn.externo/foto.jpg');
    expect(urlArchivo(null)).toBeNull();
    expect(urlArchivo(undefined)).toBeNull();
  });
});
