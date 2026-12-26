import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  canjeCorrecto,
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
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
    expect(rutaActual(enrutador)).toBe('/resumen');
    await waitFor(() => expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(corteFino.id));
  });

  it('AUT-09: una membresia BARBERO no cuenta: con una PROPIETARIO se elige esa sin preguntar', async () => {
    conSesionGuardada(perfilCon([comoBarbero, corteFino]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it('HU-AUT-02: solo con membresias BARBERO no hay barberia activa y ve Sin acceso', async () => {
    conSesionGuardada(perfilCon([comoBarbero]));
    const { enrutador } = renderizarPanel('/elegir-barberia');

    await screen.findByRole('heading', { name: '¿Cómo usas Barlis?' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });

  it('AUT-09, T8.62: con varias muestra dirección por fila, flecha y botón secundario para registrar otra', async () => {
    const api = conSesionGuardada(perfilCon([corteFino, comoBarbero, barbaNegra]));
    api.responder(`GET /barberias/${corteFino.barberia.id}`, () =>
      json({ datos: { id: corteFino.barberia.id, direccion: 'Av. 9 de Octubre 120' } }),
    );
    api.responder(`GET /barberias/${barbaNegra.barberia.id}`, () =>
      json({ datos: { id: barbaNegra.barberia.id, direccion: 'Calle Panamá 305' } }),
    );
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(rutaActual(enrutador)).toBe('/elegir-barberia');
    expect(await screen.findByText('Av. 9 de Octubre 120')).toBeInTheDocument();
    expect(screen.getByText('Calle Panamá 305')).toBeInTheDocument();
    const opciones = screen.getAllByRole('listitem').map((opcion) => opcion.textContent);
    expect(opciones[0]).toContain('Barba Negra');
    expect(opciones[1]).toContain('Corte Fino');
    expect(screen.getByRole('link', { name: 'Registrar otra barbería' })).toHaveAttribute(
      'data-variant',
      'outline',
    );

    fireEvent.click(screen.getByRole('button', { name: /Corte Fino/ }));

    expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(corteFino.id);
  });

  it('AUT-09: con varias respeta la guardada y el conmutador cambia de barbería', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, elEstilo.id);
    conSesionGuardada(perfilCon([barbaNegra, corteFino, elEstilo]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('El Estilo');
    fireEvent.click(screen.getByRole('button', { name: /El Estilo/ }));

    const lista = within(await screen.findByRole('list', { name: 'Barbería activa' }));
    expect(lista.getByRole('button', { name: 'El Estilo' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    fireEvent.click(lista.getByRole('button', { name: 'Barba Negra' }));

    expect(await barberiaActiva()).toHaveTextContent('Barba Negra');
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(barbaNegra.id);
  });

  it('AUT-09: si la guardada ya no aparece en /usuarios/yo, usa la primera por nombre', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, '6f1c2a40-0000-4000-8000-000000000999');
    conSesionGuardada(perfilCon([elEstilo, corteFino, barbaNegra]));
    const { enrutador } = renderizarPanel('/');

    expect(await barberiaActiva()).toHaveTextContent('Barba Negra');
    expect(rutaActual(enrutador)).toBe('/resumen');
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
    localStorage.setItem(`barberly.visibleOculta.${corteFino.barberia.id}`, '1');
    const api = conSesionGuardada(perfilCon([corteFino, barbaNegra]));
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull();
    expect(localStorage.getItem(`barberly.visibleOculta.${corteFino.barberia.id}`)).toBeNull();
  });

  describe('conmutador con cambios sin guardar', () => {
    async function abrirDatosYEditar() {
      localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
      const api = conSesionGuardada(perfilCon([corteFino, barbaNegra]));
      api.responder(`GET /barberias/${corteFino.barberia.id}`, () =>
        json({
          datos: {
            id: corteFino.barberia.id,
            nombre: 'Corte Fino',
            descripcion: 'Cortes clásicos y degradados.',
            direccion: 'Av. V. E. Estrada 412, Guayaquil',
            telefono: '+593991234567',
            urlPortada: null,
            latitud: null,
            longitud: null,
            abierta: false,
            horarios: [],
            cierres: [],
            zonaHoraria: 'America/Guayaquil',
            publicada: false,
            activo: true,
          },
        }),
      );
      renderizarPanel('/barberia');
      fireEvent.change(await screen.findByLabelText('Nombre'), {
        target: { value: 'Otro nombre' },
      });
    }

    async function elegirBarbaNegra() {
      fireEvent.click(await screen.findByRole('button', { name: /Corte Fino/ }));
      const lista = within(await screen.findByRole('list', { name: 'Barbería activa' }));
      fireEvent.click(lista.getByRole('button', { name: 'Barba Negra' }));
    }

    it('pide confirmacion y al cancelar sigue en la misma barberia', async () => {
      await abrirDatosYEditar();
      await elegirBarbaNegra();

      const dialogo = await screen.findByRole('alertdialog');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Seguir editando' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(await barberiaActiva()).toHaveTextContent('Corte Fino');
      expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(corteFino.id);
    });

    it('al confirmar cambia de barberia', async () => {
      await abrirDatosYEditar();
      await elegirBarbaNegra();

      const dialogo = await screen.findByRole('alertdialog');
      fireEvent.click(within(dialogo).getByRole('button', { name: 'Salir sin guardar' }));
      await waitFor(() => expect(barberiaActiva()).resolves.toHaveTextContent('Barba Negra'));
    });

    it('sin cambios cambia directo', async () => {
      localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
      conSesionGuardada(perfilCon([corteFino, barbaNegra]));
      renderizarPanel('/resumen');
      await elegirBarbaNegra();

      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
      await waitFor(() => expect(barberiaActiva()).resolves.toHaveTextContent('Barba Negra'));
    });
  });

  it('AUT-09: si la renovacion al abrir es rechazada, otro usuario no hereda la barberia guardada', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
    const api = conSesionGuardada(perfilCon([barbaNegra, corteFino]));
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto(true, 'acceso-otro'));
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    await waitFor(() => expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull());
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'otro@correo.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(rutaActual(enrutador)).toBe('/elegir-barberia');
  });

  it('AUT-09: al iniciar sesion se descarta una barberia guardada de antes', async () => {
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
    const api = conSesionGuardada(perfilCon([barbaNegra, corteFino]));
    localStorage.removeItem('barberly.metodoAcceso');
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto(true, 'acceso-otro'));
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'otro@correo.com' } });
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'clave1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    await screen.findByRole('heading', { name: 'Elige tu barbería' });
    expect(rutaActual(enrutador)).toBe('/elegir-barberia');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull();
  });
});
