import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  conSesionGuardada,
  crearApiFalsa,
  errorApi,
  json,
  membresia,
  perfilCon,
  usuario,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const propietario = perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]);

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

describe('Editar perfil (AUT-05)', () => {
  it('AUT-05: desde / abre Editar perfil con sus datos y envia el telefono normalizado', async () => {
    const api = conSesionGuardada(propietario, { ...propietario, telefono: '+593991234568' });
    api.responder('PATCH /usuarios/yo', () =>
      json({ datos: { ...usuario, telefono: '+593991234568' } }),
    );
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByRole('link', { name: 'Editar perfil' }));
    await screen.findByRole('heading', { name: 'Editar perfil' });
    expect(rutaActual(enrutador)).toBe('/perfil');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    escribir('Teléfono', '099 123 4568');
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    expect(await screen.findByText('Tus datos se actualizaron.')).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')[0]?.cuerpo).toEqual({
      nombre: 'Ana Pérez',
      telefono: '+593991234568',
    });
    expect(screen.getByLabelText('Teléfono')).toHaveValue('+593991234568');
    expect(api.solicitudes('GET /usuarios/yo')).toHaveLength(2);
  });

  it('AUT-05: valida nombre y telefono con las reglas del registro', async () => {
    const api = conSesionGuardada(propietario);
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Editar perfil' });
    escribir('Nombre', 'A');
    escribir('Teléfono', '12');
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    expect(
      await screen.findByText('El nombre debe tener al menos 2 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a /perfil', async () => {
    conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });
});

describe('Cambiar contraseña retirado (AUT-06, D-40)', () => {
  it('D-40: / ya no ofrece cambiar la contraseña y /perfil/clave es una ruta desconocida (404)', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/perfil/clave');

    expect(await screen.findByText('No encontramos esta página.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/perfil/clave');
    expect(screen.queryByRole('link', { name: 'Cambiar contraseña' })).not.toBeInTheDocument();
  });
});

describe('Completa tu perfil (D-40, AUT-05)', () => {
  const incompleto = { ...propietario, telefono: null, perfilCompleto: false };

  it('D-40: con perfilCompleto falso ninguna ruta de administracion se abre', async () => {
    const api = conSesionGuardada(incompleto);
    const { enrutador } = renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Teléfono')).toHaveValue('');
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('D-40: pide nombre y telefono, los guarda con PATCH /usuarios/yo y entra', async () => {
    const api = conSesionGuardada(incompleto, propietario);
    api.responder('PATCH /usuarios/yo', () => json({ datos: usuario }));
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    escribir('Teléfono', '099 123 4567');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    const [solicitud] = api.solicitudes('PATCH /usuarios/yo');
    expect(solicitud?.cuerpo).toEqual({ nombre: 'Ana Pérez', telefono: '+593991234567' });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
  });

  it('D-40: el telefono es obligatorio y se valida antes de enviar', async () => {
    const api = conSesionGuardada(incompleto);
    renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    escribir('Nombre', 'A');
    escribir('Teléfono', '12');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(
      await screen.findByText('El nombre debe tener al menos 2 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('D-40: DATOS_INVALIDOS de la API se muestra junto al campo y sigue en la pantalla', async () => {
    const api = conSesionGuardada(incompleto);
    api.responder('PATCH /usuarios/yo', () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'telefono', mensaje: 'El teléfono debe tener de 7 a 15 dígitos' },
      ]),
    );
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    escribir('Teléfono', '0991234567');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByLabelText('Teléfono')).toHaveAttribute('aria-invalid', 'true');
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
  });

  it('D-40: con el perfil completo, /completar-perfil lleva a /', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('sin sesion, /completar-perfil lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });
});
