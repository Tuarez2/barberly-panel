import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  crearApiFalsa,
  errorApi,
  json,
  perfil,
  RENOVACION_NUEVA,
  usuario,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_RENOVACION } from '@/sesion/almacen-sesion';

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

async function iniciar(correo = 'Ana@Correo.com', clave = 'clave1234') {
  await screen.findByRole('heading', { name: 'Qué bueno verte' });
  escribir('Correo', correo);
  escribir('Contraseña', clave);
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

function respuestaInicio() {
  return json({
    datos: { usuario, tokenAcceso: 'acceso-secreto', tokenRenovacion: RENOVACION_NUEVA },
  });
}

describe('Inicio de sesion (HU-AUT-02, AUT-02, D-16)', () => {
  it('valida con el contrato antes de enviar', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/iniciar-sesion');

    await iniciar('no-es-correo', '');

    expect(await screen.findByText('Escribe un correo válido')).toBeInTheDocument();
    expect(screen.getByText('Escribe tu contraseña')).toBeInTheDocument();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('HU-AUT-02: con credenciales correctas de un propietario entra a /', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/iniciar-sesion', respuestaInicio);
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/');
    expect(api.solicitudes('POST /autenticacion/iniciar-sesion')[0]?.cuerpo).toEqual({
      correo: 'ana@correo.com',
      clave: 'clave1234',
      dispositivo: 'panel web',
    });
    expect(api.solicitudes('GET /usuarios/yo')[0]?.autorizacion).toBe('Bearer acceso-secreto');
  });

  it('D-12: el token de acceso nunca aparece en localStorage, sessionStorage ni cookies', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/iniciar-sesion', respuestaInicio);
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
    renderizarPanel('/iniciar-sesion');

    await iniciar();
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });

    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
    const guardado = [
      ...Object.keys(localStorage).map((clave) => `${clave}=${localStorage.getItem(clave)}`),
      ...Object.keys(sessionStorage).map((clave) => `${clave}=${sessionStorage.getItem(clave)}`),
      document.cookie,
    ].join('|');
    expect(guardado).not.toContain('acceso-secreto');
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO llega a /sin-acceso', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/iniciar-sesion', respuestaInicio);
    api.responder('GET /usuarios/yo', () => json({ datos: perfil([]) }));
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(
      await screen.findByRole('heading', { name: 'Este panel es para propietarios' }),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });

  it('CREDENCIALES_INVALIDAS: muestra el mensaje generico y no guarda sesion', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/iniciar-sesion', () =>
      errorApi('CREDENCIALES_INVALIDAS', 401),
    );
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBeNull();
  });

  it('DEMASIADAS_SOLICITUDES: pide esperar', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/iniciar-sesion', () =>
      errorApi('DEMASIADAS_SOLICITUDES', 429),
    );
    renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
    );
  });

  it('sin conexion: lo dice sin cerrar el formulario', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/iniciar-sesion', () => {
      throw new TypeError('Failed to fetch');
    });
    renderizarPanel('/iniciar-sesion');

    await iniciar();

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No hay conexión'));
    expect(screen.getByLabelText('Correo')).toHaveValue('Ana@Correo.com');
  });

  it('lleva a /registro', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    fireEvent.click(await screen.findByRole('link', { name: 'Crear cuenta' }));

    await screen.findByRole('heading', { name: 'Crea tu cuenta' });
    expect(rutaActual(enrutador)).toBe('/registro');
  });
});
