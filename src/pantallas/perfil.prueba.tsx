import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  RENOVACION_NUEVA,
  usuario,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_RENOVACION } from '@/sesion/almacen-sesion';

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
    expect(rutaActual(enrutador)).toBe('/perfil/editar');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');

    escribir('Teléfono', '099 123 4568');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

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
    renderizarPanel('/perfil/editar');

    await screen.findByRole('heading', { name: 'Editar perfil' });
    escribir('Nombre', 'A');
    escribir('Teléfono', '12');
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(
      await screen.findByText('El nombre debe tener al menos 2 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a /perfil/editar', async () => {
    conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/perfil/editar');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });
});

describe('Cambiar contrasena (AUT-06, D-05)', () => {
  async function cambiar(actual: string, nueva: string) {
    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', actual);
    escribir('Contraseña nueva', nueva);
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  }

  it('AUT-06: desde / cambia la contraseña con la actual correcta (204)', async () => {
    const api = conSesionGuardada(propietario);
    api.responder('PATCH /usuarios/yo/clave', () => new Response(null, { status: 204 }));
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByRole('link', { name: 'Cambiar contraseña' }));
    expect(rutaActual(enrutador)).toBe('/perfil/clave');
    await cambiar('clave1234', 'nueva1234');

    expect(await screen.findByText('Tu contraseña se cambió.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes('PATCH /usuarios/yo/clave');
    expect(solicitud?.cuerpo).toEqual({ claveActual: 'clave1234', claveNueva: 'nueva1234' });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('');
  });

  it('D-05: con la actual incorrecta (CREDENCIALES_INVALIDAS) muestra el error y NO cierra la sesion', async () => {
    const api = conSesionGuardada(propietario);
    api.responder('PATCH /usuarios/yo/clave', () => errorApi('CREDENCIALES_INVALIDAS', 401));
    const { enrutador } = renderizarPanel('/perfil/clave');

    await cambiar('equivocada1', 'nueva1234');

    expect(await screen.findByText('La contraseña actual no es correcta.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/perfil/clave');
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
    expect(api.solicitudes('POST /autenticacion/cerrar-sesion')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/renovar')).toHaveLength(1);
    expect(screen.getByLabelText('Contraseña actual')).toHaveAttribute('aria-invalid', 'true');
  });

  it('AUT-06: con 5 fallos (DEMASIADAS_SOLICITUDES) muestra la espera', async () => {
    const api = conSesionGuardada(propietario);
    api.responder('PATCH /usuarios/yo/clave', () => errorApi('DEMASIADAS_SOLICITUDES', 429));
    renderizarPanel('/perfil/clave');

    await cambiar('clave1234', 'nueva1234');

    expect(
      await screen.findByText('Demasiados intentos. Espera unos minutos e intenta de nuevo.'),
    ).toBeInTheDocument();
    expect(localStorage.getItem(CLAVE_RENOVACION)).toBe(RENOVACION_NUEVA);
  });

  it('AUT-06: una nueva de 7 caracteres muestra el requisito y no se envia', async () => {
    const api = conSesionGuardada(propietario);
    renderizarPanel('/perfil/clave');

    await cambiar('clave1234', 'nueva12');

    expect(
      await screen.findByText('La contraseña debe tener al menos 8 caracteres'),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.solicitudes('PATCH /usuarios/yo/clave')).toHaveLength(0));
  });
});
