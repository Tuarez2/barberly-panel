import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configurarCliente, ErrorApi, pedir } from './cliente';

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

    const error = await pedir('/autenticacion/registro', { metodo: 'POST', cuerpo: {} }).catch(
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
});
