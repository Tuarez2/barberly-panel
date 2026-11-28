import { fireEvent, screen } from '@testing-library/react';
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

const validos = {
  Nombre: 'Ana Pérez',
  Correo: 'ana@correo.com',
  Teléfono: '099 123 4567',
  Contraseña: 'clave1234',
};

async function registrar(cambios: Partial<typeof validos> = {}) {
  await screen.findByRole('heading', { name: 'Crea tu cuenta' });
  for (const [etiqueta, valor] of Object.entries({ ...validos, ...cambios })) {
    fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
}

describe('Registro (HU-AUT-01, AUT-01, D-14)', () => {
  it('HU-AUT-01: con una contraseña de menos de 8 caracteres dice que requisito falta', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/registro');

    await registrar({ Contraseña: 'abc12' });

    expect(
      await screen.findByText('La contraseña debe tener al menos 8 caracteres'),
    ).toBeInTheDocument();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('valida nombre, correo, telefono y contraseña con el contrato', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/registro');

    await registrar({ Nombre: 'A', Correo: 'ana', Teléfono: '12', Contraseña: 'solotexto' });

    expect(
      await screen.findByText('El nombre debe tener al menos 2 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('Escribe un correo válido')).toBeInTheDocument();
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
    expect(screen.getByText('La contraseña debe tener al menos un número')).toBeInTheDocument();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('HU-AUT-01: con datos validos crea la cuenta, abre la sesion y, sin barberia, ve Sin acceso', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/registro', () =>
      json(
        { datos: { usuario, tokenAcceso: 'acceso-secreto', tokenRenovacion: RENOVACION_NUEVA } },
        201,
      ),
    );
    api.responder('GET /usuarios/yo', () => json({ datos: perfil([]) }));
    const { enrutador } = renderizarPanel('/registro');

    await registrar();

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
    expect(api.solicitudes('POST /autenticacion/registro')[0]?.cuerpo).toEqual({
      nombre: 'Ana Pérez',
      correo: 'ana@correo.com',
      telefono: '+593991234567',
      clave: 'clave1234',
      dispositivo: 'panel web',
    });
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
    expect(JSON.stringify({ ...localStorage })).not.toContain('acceso-secreto');
  });

  it('HU-AUT-01: con un correo ya registrado muestra un error claro', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/registro', () => errorApi('CORREO_REGISTRADO', 409));
    const { enrutador } = renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe una cuenta con ese correo. Inicia sesión.',
    );
    expect(rutaActual(enrutador)).toBe('/registro');
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBeNull();
  });

  it('DEMASIADAS_SOLICITUDES: pide esperar', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/registro', () => errorApi('DEMASIADAS_SOLICITUDES', 429));
    renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
    );
  });

  it('DATOS_INVALIDOS de la API: muestra cada mensaje junto a su campo', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/registro', () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'telefono', mensaje: 'El teléfono debe tener de 7 a 15 dígitos' },
      ]),
    );
    renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByLabelText('Teléfono')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
  });

  it('lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/registro');

    fireEvent.click(await screen.findByRole('link', { name: 'Iniciar sesión' }));

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });
});
