import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ESTILOS_CORTE, FAMILIAS_CORTE } from '@/api/contrato';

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
    sinAnticipo: false,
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

// El botón Guardar de la cabecera (con cambios hay otro igual en la barra inferior).
const agregar = () => fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

afterEach(() => vi.unstubAllGlobals());

function abrirNuevo(servicios: unknown[] = []) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_SERVICIOS, () => json({ datos: servicios, meta: { total: servicios.length } }));
  api.responder(GET_BARBERIA, () => json({ datos: {} }));
  const resultado = renderizarPanel('/servicios/nuevo');
  return { api, ...resultado };
}

describe('Servicios (ADM-02, ADM-14, Hueco 3)', () => {
  it('ADM-14: desde Gestion lista activos e inactivos con incluirInactivos=true y sus estilos por nombre', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () => json({ datos: { id: ID, publicada: true } }));
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio(), barba], meta: { total: 2 } }));
    const { enrutador } = renderizarPanel('/resumen');

    fireEvent.click(await screen.findByRole('link', { name: 'Mi barbería' }));
    const pestanas = await screen.findByRole('navigation', { name: 'Pestañas de Mi barbería' });
    fireEvent.click(within(pestanas).getByRole('link', { name: 'Servicios' }));
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Servicios' });
    expect(rutaActual(enrutador)).toBe('/servicios');

    const tabla = await screen.findByRole('table');
    const filaActiva = within(tabla).getByRole('row', { name: /Corte clásico/ });
    const celdaPrecio = within(filaActiva).getByText('$25.00');
    expect(celdaPrecio).toBeInTheDocument();
    expect(celdaPrecio).not.toHaveClass('cifra');
    expect(within(filaActiva).getByText('30 min')).toBeInTheDocument();
    expect(within(filaActiva).getByText('Fade medio · Undercut')).toBeInTheDocument();
    expect(within(filaActiva).queryByText('Activo')).not.toBeInTheDocument();
    const filaInactiva = within(tabla).getByRole('row', { name: /Barba/ });
    expect(within(filaInactiva).getByText('Inactivo')).toBeInTheDocument();

    const [llamada] = api.fetch.mock.calls.filter(([url]) => String(url).includes('/servicios'));
    expect(String(llamada?.[0])).toMatch(/\/servicios\?incluirInactivos=true$/);
    expect(api.solicitudes(GET_SERVICIOS)[0]?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(within(filaActiva).getByRole('link', { name: 'Editar Corte clásico' })).toHaveAttribute(
      'href',
      '/servicios/6f1c2a40-0000-4000-8000-000000000601',
    );
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agregar servicio' })).toHaveAttribute(
      'href',
      '/servicios/nuevo',
    );

    fireEvent.click(filaActiva);
    expect(rutaActual(enrutador)).toBe('/servicios/6f1c2a40-0000-4000-8000-000000000601');
  });

  it('muestra la etiqueta "Sin anticipo" solo en los servicios excluidos (tabla y móvil)', async () => {
    const excluido = servicio({
      id: '6f1c2a40-0000-4000-8000-000000000603',
      nombre: 'Perfilado de cejas',
      sinAnticipo: true,
    });
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio(), excluido], meta: { total: 2 } }));
    renderizarPanel('/servicios');

    const tabla = await screen.findByRole('table');
    const filaNormal = within(tabla).getByRole('row', { name: /Corte clásico/ });
    const filaExcluida = within(tabla).getByRole('row', { name: /Perfilado de cejas/ });
    expect(within(filaNormal).queryByText('Sin anticipo')).not.toBeInTheDocument();
    expect(within(filaExcluida).getByText('Sin anticipo')).toBeInTheDocument();
  });

  it('PNL-01: en movil la lista son tarjetas, no tabla', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio()], meta: { total: 1 } }));
    renderizarPanel('/servicios');

    expect(await screen.findByText('$25.00 · 30 min')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar Corte clásico' })).toBeInTheDocument();
  });

  it('sin servicios invita a agregar el primero', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [], meta: { total: 0 } }));
    const { enrutador } = renderizarPanel('/servicios');

    expect(await screen.findByText('Aún no hay servicios')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Agregar servicio' }));
    await screen.findByRole('heading', { name: 'Agregar servicio' });
    expect(rutaActual(enrutador)).toBe('/servicios/nuevo');
  });

  it('D-07: con todos inactivos avisa que no se puede reservar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [barba], meta: { total: 1 } }));
    renderizarPanel('/servicios');

    expect(await screen.findByText(/No tienes servicios activos/)).toBeInTheDocument();
  });

  it('sin red muestra el error y reintenta', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, sinRed, () => json({ datos: [servicio()], meta: { total: 1 } }));
    renderizarPanel('/servicios');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus servicios.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Corte clásico')).toBeInTheDocument();
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a Servicios', async () => {
    const api = conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/servicios/nuevo');

    await screen.findByRole('heading', { name: '¿Cómo usas Barlis?' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
    expect(api.solicitudes(GET_SERVICIOS)).toHaveLength(0);
  });
});

describe('Cortes del servicio (D-131)', () => {
  const abrir = async () => {
    const { api } = abrirNuevo();
    api.responder(POST_SERVICIO, () => json({ datos: servicio() }, 201));
    await screen.findByRole('heading', { name: 'Agregar servicio' });
    return api;
  };
  const enviados = async (api: Awaited<ReturnType<typeof abrir>>) => {
    escribir('Nombre', 'Corte');
    escribir('Precio (USD)', '12');
    agregar();
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Servicios' });
    return (api.solicitudes(POST_SERVICIO)[0]?.cuerpo as { etiquetasEstilo: string[] })
      .etiquetasEstilo;
  };
  const boton = (nombre: string | RegExp | ((nombre: string) => boolean)) =>
    screen.getByRole('button', { name: nombre });

  it('sin cortes elegidos explica para que sirven; el elegido queda arriba y se puede quitar', async () => {
    await abrir();
    const aviso = /Marca los cortes que incluye para que el asesor lo sugiera/;
    expect(screen.getByText(aviso)).toBeInTheDocument();

    fireEvent.click(boton('Taper'));
    const elegidos = screen.getByRole('group', { name: 'Elegidos (1)' });
    expect(screen.queryByText(aviso)).not.toBeInTheDocument();

    fireEvent.click(within(elegidos).getByRole('button', { name: 'Quitar Taper' }));
    expect(screen.getByText(aviso)).toBeInTheDocument();
  });

  it('busca por otro nombre sin tildes ni mayusculas y Enter no guarda', async () => {
    const api = await abrir();
    const buscador = screen.getByRole('searchbox', { name: 'Buscar corte o apodo…' });

    fireEvent.change(buscador, { target: { value: 'CLASICO' } });
    const resultados = screen.getByRole('group', { name: 'Resultados de la búsqueda' });
    expect(within(resultados).getAllByRole('button').length).toBeGreaterThan(0);
    expect(screen.queryByRole('group', { name: 'Los más pedidos' })).not.toBeInTheDocument();
    fireEvent.keyDown(buscador, { key: 'Enter' });
    expect(api.solicitudes(POST_SERVICIO)).toHaveLength(0);

    fireEvent.change(buscador, { target: { value: 'zzz' } });
    expect(screen.getByText('No hay cortes con ese nombre.')).toBeInTheDocument();
  });

  it('«Marcar toda la familia» incluye los de catalogo, con su aviso, y «Quitar todos» la vacia', async () => {
    const api = await abrir();
    const familia = () => boton(/^Trenzas y locs \(/);
    expect(familia()).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(familia());
    const grupo = screen.getByRole('group', { name: 'Trenzas y locs' });
    expect(
      within(grupo).getByText(
        'El asesor no lo sugiere, pero tus clientes lo verán en tus trabajos.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(within(grupo).getByRole('button', { name: 'Marcar toda la familia' }));
    const total = ESTILOS_CORTE.filter((estilo) => estilo.familia === 'Trenzas y locs').length;
    expect(familia()).toHaveTextContent(`Trenzas y locs (${total}/${total})`);

    fireEvent.click(within(grupo).getByRole('button', { name: 'Quitar todos' }));
    expect(familia()).toHaveTextContent(`Trenzas y locs (0/${total})`);
    fireEvent.click(within(grupo).getByRole('button', { name: 'Marcar toda la familia' }));
    expect(await enviados(api)).toHaveLength(total);
  });

  it('con los 96 cortes recomendables en un servicio se guardan todos, en el orden de la lista', async () => {
    const api = await abrir();

    for (const familia of FAMILIAS_CORTE) {
      fireEvent.click(boton((nombre) => nombre.startsWith(`${familia} (`)));
      const grupo = screen.getByRole('group', { name: familia });
      fireEvent.click(within(grupo).getByRole('button', { name: 'Marcar toda la familia' }));
      fireEvent.click(boton((nombre) => nombre.startsWith(`${familia} (`)));
    }
    for (const estilo of ESTILOS_CORTE.filter((uno) => !uno.recomendable)) {
      const quitar = screen.getByRole('button', { name: `Quitar ${estilo.nombre}` });
      fireEvent.click(quitar);
    }

    expect(await enviados(api)).toEqual(
      ESTILOS_CORTE.filter((estilo) => estilo.recomendable).map((estilo) => estilo.codigo),
    );
  }, 30_000);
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
    fireEvent.click(screen.getByRole('button', { name: 'Fade medio' }));
    expect(screen.getByRole('button', { name: 'Fade medio' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    api.responder(GET_SERVICIOS, () => json({ datos: [creado], meta: { total: 1 } }));
    agregar();

    expect(await screen.findByText('Agregamos Corte clásico.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/servicios');
    const [solicitud] = api.solicitudes(POST_SERVICIO);
    expect(solicitud?.cuerpo).toEqual({
      nombre: 'Corte clásico',
      descripcion: 'Tijera y máquina.',
      etiquetasEstilo: ['fade', 'taper'],
      precio: '25.00',
      duracionMinutos: 45,
    });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(await screen.findByText('45 min')).toBeInTheDocument();
  });

  it('D-49: sin estilos envia [] y omite la descripcion vacia', async () => {
    const { api } = abrirNuevo();
    api.responder(POST_SERVICIO, () => json({ datos: servicio({ etiquetasEstilo: [] }) }, 201));
    await screen.findByRole('heading', { name: 'Agregar servicio' });

    escribir('Nombre', 'Corte');
    escribir('Precio (USD)', '12,5');
    agregar();

    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Servicios' });
    expect(api.solicitudes(POST_SERVICIO)[0]?.cuerpo).toEqual({
      nombre: 'Corte',
      etiquetasEstilo: [],
      precio: '12.50',
      duracionMinutos: 30,
    });
  });

  it('RN-22: la duracion va de 15 a 240 minutos de 15 en 15', async () => {
    abrirNuevo();
    const duracion = await screen.findByLabelText('Duración');
    expect(duracion).toHaveAttribute('aria-valuemin', '15');
    expect(duracion).toHaveAttribute('aria-valuemax', '240');
    expect(duracion).toHaveValue('30');

    fireEvent.click(screen.getByRole('button', { name: 'Sumar 15 minutos' }));
    expect(duracion).toHaveValue('45');
    fireEvent.click(screen.getByRole('button', { name: 'Quitar 15 minutos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar 15 minutos' }));
    expect(duracion).toHaveValue('15');
    expect(screen.getByRole('button', { name: 'Quitar 15 minutos' })).toBeDisabled();
  });

  it('PNL-01: Guardar esta deshabilitado sin cambios; el precio lleva prefijo $ y 2 decimales', async () => {
    abrirNuevo();
    await screen.findByRole('heading', { name: 'Agregar servicio' });
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    escribir('Precio (USD)', '12,5');
    fireEvent.blur(screen.getByLabelText('Precio (USD)'));
    expect(screen.getByLabelText('Precio (USD)')).toHaveValue('12.50');
    expect(screen.getByText('$')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Tienes cambios sin guardar' })).toBeInTheDocument();
  });

  it('RN-22: valida nombre y precio antes de enviar', async () => {
    const { api } = abrirNuevo();
    await screen.findByRole('heading', { name: 'Agregar servicio' });

    escribir('Nombre', ' ');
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
    expect(rutaActual(enrutador)).toBe('/servicios/nuevo');
  });
});
