import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  sinRed,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const GET_SERVICIOS = `GET /barberias/${ID}/servicios`;
const POST_SERVICIO = `POST /barberias/${ID}/servicios`;
const GET_BARBERIA = `GET /barberias/${ID}`;

function servicio(cambios: Record<string, unknown> = {}) {
  return {
    id: '6f1c2a40-0000-4000-8000-000000000601',
    nombre: 'Corte clásico',
    descripcion: 'Tijera y máquina.',
    etiquetasEstilo: ['fade', 'undercut'],
    precio: '25.00',
    duracionMinutos: 30,
    activo: true,
    ...cambios,
  };
}

const barba = servicio({
  id: '6f1c2a40-0000-4000-8000-000000000602',
  nombre: 'Barba',
  descripcion: null,
  etiquetasEstilo: [],
  precio: '10.00',
  duracionMinutos: 15,
  activo: false,
});

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

const agregar = () => fireEvent.click(screen.getByRole('button', { name: 'Agregar servicio' }));

function abrirNuevo(servicios: unknown[] = []) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_SERVICIOS, () => json({ datos: servicios, meta: { total: servicios.length } }));
  api.responder(GET_BARBERIA, () => json({ datos: {} }));
  const resultado = renderizarPanel('/gestion/servicios/nuevo');
  return { api, ...resultado };
}

describe('Servicios (ADM-02, ADM-14, Hueco 3)', () => {
  it('ADM-14: desde Gestion lista activos e inactivos con incluirInactivos=true y sus estilos por nombre', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () => json({ datos: { id: ID, publicada: true } }));
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio(), barba], meta: { total: 2 } }));
    const { enrutador } = renderizarPanel('/gestion');

    fireEvent.click(await screen.findByRole('link', { name: /Servicios/ }));
    await screen.findByRole('heading', { name: 'Servicios' });
    expect(rutaActual(enrutador)).toBe('/gestion/servicios');

    const activos = await screen.findByRole('region', { name: 'Activos' });
    expect(within(activos).getByText('Corte clásico')).toBeInTheDocument();
    expect(within(activos).getByText('$25.00 · 30 min')).toBeInTheDocument();
    expect(within(activos).getByText('Fade clásico · Undercut')).toBeInTheDocument();
    const inactivos = screen.getByRole('region', { name: 'Inactivos' });
    expect(within(inactivos).getByText('Barba')).toBeInTheDocument();
    expect(within(inactivos).getByText('Inactivo')).toBeInTheDocument();

    const [llamada] = api.fetch.mock.calls.filter(([url]) => String(url).includes('/servicios'));
    expect(String(llamada?.[0])).toMatch(/\/servicios\?incluirInactivos=true$/);
    expect(api.solicitudes(GET_SERVICIOS)[0]?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(within(activos).getByRole('link')).toHaveAttribute(
      'href',
      '/gestion/servicios/6f1c2a40-0000-4000-8000-000000000601',
    );
  });

  it('sin servicios invita a agregar el primero', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [], meta: { total: 0 } }));
    renderizarPanel('/gestion/servicios');

    expect(await screen.findByText(/Aún no tienes servicios/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agregar servicio' })).toHaveAttribute(
      'href',
      '/gestion/servicios/nuevo',
    );
  });

  it('D-07: con todos inactivos avisa que no se puede reservar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [barba], meta: { total: 1 } }));
    renderizarPanel('/gestion/servicios');

    expect(await screen.findByText(/No tienes servicios activos/)).toBeInTheDocument();
  });

  it('sin red muestra el error y reintenta', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, sinRed, () => json({ datos: [servicio()], meta: { total: 1 } }));
    renderizarPanel('/gestion/servicios');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus servicios.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Corte clásico')).toBeInTheDocument();
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a Servicios', async () => {
    const api = conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/gestion/servicios/nuevo');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
    expect(api.solicitudes(GET_SERVICIOS)).toHaveLength(0);
  });
});

describe('Agregar servicio (ADM-02, RN-22, D-49)', () => {
  it('HU-ADM-01: crea con POST, normaliza el precio, envia los codigos de estilo y vuelve a la lista', async () => {
    const creado = servicio({ etiquetasEstilo: ['fade', 'taper'], duracionMinutos: 45 });
    const { api, enrutador } = abrirNuevo();
    api.responder(POST_SERVICIO, () => json({ datos: creado }, 201));
    await screen.findByRole('heading', { name: 'Agregar servicio' });

    escribir('Nombre', '  Corte clásico ');
    escribir('Descripción (opcional)', 'Tijera y máquina.');
    escribir('Precio (USD)', '25');
    escribir('Duración', '45');
    fireEvent.click(screen.getByRole('button', { name: 'Taper' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fade clásico' }));
    expect(screen.getByRole('button', { name: 'Fade clásico' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    api.responder(GET_SERVICIOS, () => json({ datos: [creado], meta: { total: 1 } }));
    agregar();

    expect(await screen.findByText('Agregamos Corte clásico a tus servicios.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/gestion/servicios');
    const [solicitud] = api.solicitudes(POST_SERVICIO);
    expect(solicitud?.cuerpo).toEqual({
      nombre: 'Corte clásico',
      descripcion: 'Tijera y máquina.',
      etiquetasEstilo: ['fade', 'taper'],
      precio: '25.00',
      duracionMinutos: 45,
    });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(await screen.findByText('$25.00 · 45 min')).toBeInTheDocument();
  });

  it('D-49: sin estilos envia [] y omite la descripcion vacia', async () => {
    const { api } = abrirNuevo();
    api.responder(POST_SERVICIO, () => json({ datos: servicio({ etiquetasEstilo: [] }) }, 201));
    await screen.findByRole('heading', { name: 'Agregar servicio' });

    escribir('Nombre', 'Corte');
    escribir('Precio (USD)', '12,5');
    agregar();

    await screen.findByRole('heading', { name: 'Servicios' });
    expect(api.solicitudes(POST_SERVICIO)[0]?.cuerpo).toEqual({
      nombre: 'Corte',
      etiquetasEstilo: [],
      precio: '12.50',
      duracionMinutos: 30,
    });
  });

  it('RN-22: la duracion solo ofrece multiplos de 15 entre 15 y 240', async () => {
    abrirNuevo();
    const duracion = await screen.findByLabelText('Duración');
    const opciones = within(duracion)
      .getAllByRole('option')
      .map((opcion) => Number(opcion.getAttribute('value')));
    expect(opciones[0]).toBe(15);
    expect(opciones.at(-1)).toBe(240);
    expect(opciones).toHaveLength(16);
    expect(opciones.every((minutos) => minutos % 15 === 0)).toBe(true);
  });

  it('RN-22: valida nombre y precio antes de enviar', async () => {
    const { api } = abrirNuevo();
    await screen.findByRole('heading', { name: 'Agregar servicio' });

    agregar();
    expect(await screen.findByText('El nombre es obligatorio')).toBeInTheDocument();
    expect(screen.getByText('El precio es obligatorio')).toBeInTheDocument();

    escribir('Precio (USD)', '0');
    agregar();
    expect(await screen.findByText('El precio debe ser mayor que 0')).toBeInTheDocument();

    escribir('Precio (USD)', '25.123');
    agregar();
    expect(await screen.findByText(/El precio debe tener 2 decimales/)).toBeInTheDocument();
    expect(api.solicitudes(POST_SERVICIO)).toHaveLength(0);
  });

  it('HU-ADM-01: un nombre repetido (DATOS_INVALIDOS) se muestra junto al campo', async () => {
    const { api, enrutador } = abrirNuevo();
    api.responder(POST_SERVICIO, () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'nombre', mensaje: 'Ya existe un servicio con ese nombre' },
      ]),
    );
    await screen.findByRole('heading', { name: 'Agregar servicio' });

    escribir('Nombre', 'Corte clásico');
    escribir('Precio (USD)', '25.00');
    agregar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByText('Ya existe un servicio con ese nombre')).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true');
    expect(rutaActual(enrutador)).toBe('/gestion/servicios/nuevo');
  });
});
