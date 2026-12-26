import { fireEvent, screen, within } from '@testing-library/react';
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
    sinAnticipo: false,
    ...cambios,
  };
}

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

// El botón Guardar de la cabecera (con cambios hay otro igual en la barra inferior).
const guardar = () => fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

async function abrir(actual = servicio()) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_SERVICIOS, () => json({ datos: [actual], meta: { total: 1 } }));
  api.responder(GET_BARBERIA, () => json({ datos: { id: ID, publicada: true } }));
  const resultado = renderizarPanel(`/servicios/${SERVICIO_ID}`);
  await screen.findByLabelText('Precio (USD)');
  return { api, ...resultado };
}

describe('Editar servicio (ADM-02, ADM-14, RN-21, D-49)', () => {
  it('desde Servicios abre el servicio con sus valores y sus estilos marcados', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [servicio()], meta: { total: 1 } }));
    const { enrutador } = renderizarPanel('/servicios');

    fireEvent.click(await screen.findByRole('link', { name: 'Editar Corte clásico' }));
    await screen.findByRole('heading', { name: 'Editar servicio' });
    expect(rutaActual(enrutador)).toBe(`/servicios/${SERVICIO_ID}`);
    expect(screen.getByLabelText('Nombre')).toHaveValue('Corte clásico');
    expect(screen.getByLabelText('Descripción (opcional)')).toHaveValue('Tijera y máquina.');
    expect(screen.getByLabelText('Precio (USD)')).toHaveValue('25.00');
    expect(screen.getByLabelText('Duración')).toHaveValue('30');
    expect(screen.getByRole('button', { name: 'Fade medio' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Taper' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('switch', { name: 'Servicio activo' })).toBeChecked();
    // Guardar sigue deshabilitado hasta que algo cambie (Principio de UI 3).
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    const migas = screen.getByRole('navigation', { name: 'Migas de pan' });
    fireEvent.click(within(migas).getByRole('link', { name: 'Servicios' }));
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Servicios' });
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
    fireEvent.click(screen.getByRole('button', { name: 'Fade medio' }));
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

  it('sin cambios reales no envia nada (25 y 25.00 son lo mismo)', async () => {
    const { api } = await abrir();

    escribir('Precio (USD)', '25');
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

  it('RN-21: desactivar pide confirmar, dice el impacto y envia PATCH { activo: false } sin eliminar', async () => {
    const { api } = await abrir();
    api.responder(PATCH_SERVICIO, () => json({ datos: servicio({ activo: false }) }));

    fireEvent.click(screen.getByRole('switch', { name: 'Servicio activo' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Los clientes ya no podrán reservarlo.');
    expect(api.solicitudes(PATCH_SERVICIO)).toHaveLength(0);

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Desactivar servicio' }));

    expect(await screen.findByText('El servicio quedó inactivo.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)[0]?.cuerpo).toEqual({ activo: false });
    expect(screen.getByRole('switch', { name: 'Servicio activo' })).not.toBeChecked();
    expect(screen.getByText('Inactivo')).toBeInTheDocument();
    expect(api.fetch.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);
  });

  it('RN-21: cancelar el AlertDialog no cambia nada', async () => {
    const { api } = await abrir();

    fireEvent.click(screen.getByRole('switch', { name: 'Servicio activo' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }),
    );

    expect(api.solicitudes(PATCH_SERVICIO)).toHaveLength(0);
    expect(screen.getByRole('switch', { name: 'Servicio activo' })).toBeChecked();
  });

  it('ADM-14: reactiva un servicio inactivo con PATCH { activo: true } sin confirmar', async () => {
    const { api } = await abrir(servicio({ activo: false }));
    api.responder(PATCH_SERVICIO, () => json({ datos: servicio({ activo: true }) }));

    fireEvent.click(screen.getByRole('switch', { name: 'Servicio activo' }));

    expect(await screen.findByText('El servicio volvió a estar activo.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)[0]?.cuerpo).toEqual({ activo: true });
    expect(screen.getByRole('switch', { name: 'Servicio activo' })).toBeChecked();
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

  it('D-62: permite marcar y desmarcar sinAnticipo y envia PATCH solo con ese cambio', async () => {
    const { api } = await abrir();
    api.responder(PATCH_SERVICIO, () => json({ datos: servicio({ sinAnticipo: true }) }));

    const interruptor = screen.getByRole('switch', { name: 'No pedir anticipo' });
    expect(interruptor).not.toBeChecked();
    fireEvent.click(interruptor);
    guardar();

    expect(await screen.findByText('Los cambios del servicio se guardaron.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_SERVICIO)[0]?.cuerpo).toEqual({ sinAnticipo: true });
    expect(screen.getByRole('switch', { name: 'No pedir anticipo' })).toBeChecked();
  });

  it('PO-06: un servicio que no esta en la barberia activa no se muestra', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [], meta: { total: 0 } }));
    renderizarPanel(`/servicios/${SERVICIO_ID}`);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No encontramos este servicio en tu barbería.',
    );
    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument();
  });
});
