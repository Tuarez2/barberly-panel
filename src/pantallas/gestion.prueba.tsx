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
const RUTA_BARBERIA = `GET /barberias/${corteFino.barberia.id}`;

function detalleBarberia(cambios: Record<string, unknown> = {}) {
  return {
    id: corteFino.barberia.id,
    nombre: 'Corte Fino',
    descripcion: 'Cortes clásicos y degradados.',
    direccion: 'Av. V. E. Estrada 412, Guayaquil',
    telefono: '+593991234567',
    urlPortada: null,
    abierta: false,
    horarios: [],
    cierres: [],
    zonaHoraria: 'America/Guayaquil',
    publicada: true,
    activo: true,
    ...cambios,
  };
}

describe('Gestion (D-07, D-10, ADM-01)', () => {
  it('D-10: desde / abre Gestion con el menu lateral y la barberia publicada', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_BARBERIA, () => json({ datos: detalleBarberia() }));
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByRole('link', { name: 'Gestión' }));
    await screen.findByRole('heading', { name: 'Gestión' });
    expect(rutaActual(enrutador)).toBe('/gestion');

    expect(await screen.findByText('Barbería publicada')).toBeInTheDocument();
    expect(screen.getByText('Los clientes ya pueden verte y reservar.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes(RUTA_BARBERIA);
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');

    const menu = screen.getByRole('navigation', { name: 'Menú del panel' });
    expect(within(menu).getByRole('link', { name: 'Gestión' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(menu).getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
    expect(screen.getByText('Corte Fino')).toBeInTheDocument();
  });

  it('ADM-01: enlaza a Datos, Servicios y Horarios', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_BARBERIA, () => json({ datos: detalleBarberia() }));
    renderizarPanel('/gestion');

    const secciones = await screen.findByRole('navigation', { name: 'Gestión' });
    const enlaces = within(secciones).getAllByRole('link');
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual([
      '/gestion/datos',
      '/gestion/servicios',
      '/gestion/horarios',
      '/gestion/personal',
      '/gestion/resenas',
    ]);
    expect(enlaces[0]).toHaveTextContent('Datos de la barbería');
    expect(enlaces[1]).toHaveTextContent('Servicios');
    expect(enlaces[2]).toHaveTextContent('Horarios');
    expect(enlaces[4]).toHaveTextContent('Reseñas');
  });

  it('D-07: sin publicar muestra el valor guardado, sin la causa (ADM-13 fuera)', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_BARBERIA, () => json({ datos: detalleBarberia({ publicada: false }) }));
    renderizarPanel('/gestion');

    expect(await screen.findByText('Barbería no publicada')).toBeInTheDocument();
    expect(screen.queryByText('Barbería publicada')).not.toBeInTheDocument();
    expect(screen.queryByText(/te falta/i)).not.toBeInTheDocument();
  });

  it('sin red muestra el error y reintenta', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_BARBERIA, sinRed, () => json({ datos: detalleBarberia() }));
    renderizarPanel('/gestion');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tu barbería.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Barbería publicada')).toBeInTheDocument();
    expect(api.solicitudes(RUTA_BARBERIA)).toHaveLength(2);
  });

  it('PO-06: NO_ENCONTRADO se muestra como error y no enseña datos', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_BARBERIA, () => errorApi('NO_ENCONTRADO', 404));
    renderizarPanel('/gestion');

    expect(await screen.findByRole('alert')).toHaveTextContent('No encontramos lo que buscabas.');
    expect(screen.queryByText('Barbería publicada')).not.toBeInTheDocument();
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a /gestion', async () => {
    const api = conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/gestion/datos');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
    expect(api.solicitudes(RUTA_BARBERIA)).toHaveLength(0);
  });
});
