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

import { CLAVE_BARBERIA_ACTIVA } from './almacen-barberia-activa';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const barbaNegra = membresia('PROPIETARIO', 'Barba Negra', 2);
const elEstilo = membresia('PROPIETARIO', 'El Estilo', 3);
const comoBarbero = membresia('BARBERO', 'Alfa Cortes', 4);

const barberiaActiva = () => screen.findByTestId('barberia-activa');

describe('Barberia activa del propietario (AUT-09)', () => {
  it('AUT-09: con una sola membresia PROPIETARIO se elige sola y se guarda', async () => {
    conSesionGuardada(perfilCon([corteFino]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
    expect(rutaActual(enrutador)).toBe('/');
    expect(screen.queryByRole('link', { name: 'Cambiar de barbería' })).not.toBeInTheDocument();
    await waitFor(() => expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(corteFino.id));
  });

  it('AUT-09: una membresia BARBERO no cuenta: con una PROPIETARIO se elige esa sin preguntar', async () => {
    conSesionGuardada(perfilCon([comoBarbero, corteFino]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
    expect(rutaActual(enrutador)).toBe('/');
    expect(screen.queryByRole('link', { name: 'Cambiar de barbería' })).not.toBeInTheDocument();
  });

  it('HU-AUT-02: solo con membresias BARBERO no hay barberia activa y ve Sin acceso', async () => {
    conSesionGuardada(perfilCon([comoBarbero]));
    const { enrutador } = renderizarPanel('/elegir-barberia');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });

  it('AUT-09: con varias y ninguna elegida pide elegir, solo entre las PROPIETARIO y por nombre', async () => {
    conSesionGuardada(perfilCon([corteFino, comoBarbero, barbaNegra]));
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(rutaActual(enrutador)).toBe('/elegir-barberia');
    const opciones = screen.getAllByRole('listitem').map((opcion) => opcion.textContent);
    expect(opciones).toEqual(['Barba Negra', 'Corte Fino']);

    fireEvent.click(screen.getByRole('button', { name: 'Corte Fino' }));

    expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
    expect(rutaActual(enrutador)).toBe('/');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(corteFino.id);
  });

  it('AUT-09: con varias respeta la guardada y ofrece Cambiar de barbería', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, elEstilo.id);
    conSesionGuardada(perfilCon([barbaNegra, corteFino, elEstilo]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('El Estilo');
    fireEvent.click(screen.getByRole('link', { name: 'Cambiar de barbería' }));

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(screen.getByRole('button', { name: 'El Estilo' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Barba Negra' }));

    expect(await barberiaActiva()).toHaveTextContent('Barba Negra');
    expect(rutaActual(enrutador)).toBe('/');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(barbaNegra.id);
  });

  it('AUT-09: si la guardada ya no aparece en /usuarios/yo, usa la primera por nombre', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, '6f1c2a40-0000-4000-8000-000000000999');
    conSesionGuardada(perfilCon([elEstilo, corteFino, barbaNegra]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('Barba Negra');
    expect(rutaActual(enrutador)).toBe('/');
    await waitFor(() => expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(barbaNegra.id));
  });

  it('AUT-09: una guardada que es la membresia BARBERO no se usa', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, comoBarbero.id);
    conSesionGuardada(perfilCon([comoBarbero, elEstilo, corteFino]));
    renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
  });

  it('AUT-03, AUT-09: cerrar sesion borra la barberia activa guardada', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
    const api = conSesionGuardada(perfilCon([corteFino, barbaNegra]));
    api.responder('POST /autenticacion/cerrar-sesion', () => new Response(null, { status: 204 }));
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull();
  });

  it('AUT-09: si la renovacion al abrir es rechazada, otro usuario no hereda la barberia guardada', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
    const api = conSesionGuardada(perfilCon([barbaNegra, corteFino]));
    api.responder('POST /autenticacion/renovar', () => errorApi('AUTENTICACION_REQUERIDA', 401));
    api.responder('POST /autenticacion/iniciar-sesion', () =>
      json({ datos: { usuario, tokenAcceso: 'acceso-otro', tokenRenovacion: RENOVACION_NUEVA } }),
    );
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    await waitFor(() => expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull());
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'otro@correo.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(rutaActual(enrutador)).toBe('/elegir-barberia');
  });

  it('AUT-09: al iniciar sesion se descarta una barberia guardada de antes', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
    localStorage.removeItem('barberly.tokenRenovacion');
    const api = conSesionGuardada(perfilCon([barbaNegra, corteFino]));
    localStorage.removeItem('barberly.tokenRenovacion');
    api.responder('POST /autenticacion/iniciar-sesion', () =>
      json({ datos: { usuario, tokenAcceso: 'acceso-otro', tokenRenovacion: RENOVACION_NUEVA } }),
    );
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await screen.findByRole('heading', { name: 'Qué bueno verte' });
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'otro@correo.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(rutaActual(enrutador)).toBe('/elegir-barberia');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull();
  });
});
