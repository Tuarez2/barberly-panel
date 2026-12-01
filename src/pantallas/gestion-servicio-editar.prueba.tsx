import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const SERVICIO_ID = '6f1c2a40-0000-4000-8000-000000000601';
const GET_SERVICIOS = `GET /barberias/${ID}/servicios`;
const PATCH_SERVICIO = `PATCH /barberias/${ID}/servicios/${SERVICIO_ID}`;
const GET_BARBERIA = `GET /barberias/${ID}`;

function servicio(cambios: Record<string, unknown> = {}) {
  return {
    id: SERVICIO_ID,
    nombre: 'Corte clásico',
    descripcion: 'Tijera y máquina.',
    etiquetasEstilo: ['fade', 'undercut'],
    precio: '25.00',
    duracionMinutos: 30,
    activo: true,
    ...cambios,
  };
}

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

const guardar = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

async function abrir(actual = servicio()) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_SERVICIOS, () => json({ datos: [actual], meta: { total: 1 } }));
  api.responder(GET_BARBERIA, () => json({ datos: { id: ID, publicada: true } }));
  const resultado = renderizarPanel(`/gestion/servicios/${SERVICIO_ID}`);
  await screen.findByLabelText('Precio (USD)');
  return { api, ...resultado };
}

describe('Editar servicio (ADM-02, ADM-14, RN-21, D-49)', () => {
  it('desde Servicios abre el servicio con sus valores y sus estilos marcados', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio()], meta: { total: 1 } }));
    const { enrutador } = renderizarPanel('/gestion/servicios');

    fireEvent.click(await screen.findByRole('link', { name: /Corte clásico/ }));
    await screen.findByRole('heading', { name: 'Editar servicio' });
    expect(rutaActual(enrutador)).toBe(`/gestion/servicios/${SERVICIO_ID}`);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Corte clásico');
    expect(screen.getByLabelText('Descripción (opcional)')).toHaveValue('Tijera y máquina.');
    expect(screen.getByLabelText('Precio (USD)')).toHaveValue('25.00');
    expect(screen.getByLabelText('Duración')).toHaveValue('30');
    expect(screen.getByRole('button', { name: 'Fade clásico' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Taper' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Servicio activo')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'Volver a Servicios' }));
    await screen.findByRole('heading', { name: 'Servicios' });
  });

  it('ADM-02: PATCH solo con lo que cambio; las etiquetas reemplazan el conjunto y la descripcion vacia se borra', async () => {
    const { api } = await abrir();
    const editado = servicio({
      descripcion: null,
      precio: '30.00',
      duracionMinutos: 45,
      etiquetasEstilo: ['undercut', 'buzz-cut'],
    });
    api.responder(PATCH_SERVICIO, () => json({ datos: editado }));

    escribir('Descripción (opcional)', '  ');
    escribir('Precio (USD)', '30');
    escribir('Duración', '45');
    fireEvent.click(screen.getByRole('button', { name: 'Fade clásico' }));
    fireEvent.click(screen.getByRole('button', { name: 'Buzz cut' }));
    guardar();

    expect(await screen.findByText('Los cambios del servicio se guardaron.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes(PATCH_SERVICIO);
    expect(solicitud?.cuerpo).toEqual({
      descripcion: '',
      precio: '30.00',
      duracionMinutos: 45,
      etiquetasEstilo: ['undercut', 'buzz-cut'],
    });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(screen.getByLabelText('Precio (USD)')).toHaveValue('30.00');
  });

  it('sin cambios no envia nada', async () => {
    const { api } = await abrir();

    guardar();

    expect(await screen.findByText('Los cambios del servicio se guardaron.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)).toHaveLength(0);
  });

  it('D-49: las etiquetas en otro orden no cuentan como cambio', async () => {
    const { api } = await abrir(servicio({ etiquetasEstilo: ['undercut', 'fade'] }));

    fireEvent.click(screen.getByRole('button', { name: 'Taper' }));
    fireEvent.click(screen.getByRole('button', { name: 'Taper' }));
    guardar();

    expect(await screen.findByText('Los cambios del servicio se guardaron.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)).toHaveLength(0);
  });

  it('RN-21: desactiva con PATCH { activo: false } sin eliminar y Gestion recarga publicada (D-07)', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(
      GET_BARBERIA,
      () => json({ datos: { id: ID, publicada: true } }),
      () => json({ datos: { id: ID, publicada: false } }),
    );
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio()], meta: { total: 1 } }));
    api.responder(PATCH_SERVICIO, () => json({ datos: servicio({ activo: false }) }));
    renderizarPanel('/gestion');
    expect(await screen.findByText('Barbería publicada')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /Servicios/ }));
    fireEvent.click(await screen.findByRole('link', { name: /Corte clásico/ }));

    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar servicio' }));

    expect(await screen.findByText('El servicio quedó inactivo.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)[0]?.cuerpo).toEqual({ activo: false });
    expect(screen.getByText('Servicio inactivo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reactivar servicio' })).toBeInTheDocument();
    expect(api.fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);

    fireEvent.click(screen.getByRole('link', { name: 'Volver a Servicios' }));
    expect(await screen.findByText('Inactivo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Volver a Gestión' }));
    expect(await screen.findByText('Barbería no publicada')).toBeInTheDocument();
    expect(api.solicitudes(GET_BARBERIA)).toHaveLength(2);
  });

  it('ADM-14: reactiva un servicio inactivo con PATCH { activo: true }', async () => {
    const { api } = await abrir(servicio({ activo: false }));
    api.responder(PATCH_SERVICIO, () => json({ datos: servicio({ activo: true }) }));

    fireEvent.click(screen.getByRole('button', { name: 'Reactivar servicio' }));

    expect(await screen.findByText('El servicio volvió a estar activo.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)[0]?.cuerpo).toEqual({ activo: true });
    expect(screen.getByText('Servicio activo')).toBeInTheDocument();
  });

  it('DATOS_INVALIDOS de la API se muestra junto al campo', async () => {
    const { api } = await abrir();
    api.responder(PATCH_SERVICIO, () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'nombre', mensaje: 'Ya existe un servicio con ese nombre' },
      ]),
    );

    escribir('Nombre', 'Barba');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByText('Ya existe un servicio con ese nombre')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)[0]?.cuerpo).toEqual({ nombre: 'Barba' });
  });

  it('PO-06: un servicio que no esta en la barberia activa no se muestra', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [], meta: { total: 0 } }));
    renderizarPanel(`/gestion/servicios/${SERVICIO_ID}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No encontramos este servicio en tu barbería.',
    );
    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument();
  });
});
