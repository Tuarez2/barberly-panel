// E4D.G, T10.31 (D-82): pruebas de chips de marca del cliente en el panel (sin rojo primario en
// Ausencias) y de la ficha del cliente (/clientes/:clave) con historial, 404 y sin correo ni CSV.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaCliente } from '@/api/contrato';
import { MarcaClienteInsignia } from '@/componentes/marca-cliente';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const CLAVE = 'u:11111111-1111-4111-8111-111111111111';

const FICHA: FichaCliente = {
  clave: CLAVE,
  nombre: 'Diego Vera',
  telefono: '+593991112233',
  marcaCliente: 'FRECUENTE',
  visitasCompletadas: 6,
  cancelaciones: 1,
  ausencias: 0,
  gastoTotal: '90.00',
  gastoPromedio: '15.00',
  ultimaVisita: {
    fecha: '2026-11-10T15:00:00.000Z',
    servicio: { id: '22222222-2222-4222-8222-222222222222', nombre: 'Corte clásico' },
    barbero: { id: '33333333-3333-4333-8333-333333333333', nombreVisible: 'Carlos' },
  },
  intervaloDias: 14,
  proximaCita: {
    id: '44444444-4444-4444-8444-444444444444',
    iniciaEn: '2026-12-20T16:30:00.000Z',
    estado: 'CONFIRMADA',
    servicio: { id: '22222222-2222-4222-8222-222222222222', nombre: 'Corte clásico' },
    barbero: { id: '33333333-3333-4333-8333-333333333333', nombreVisible: 'Carlos' },
  },
  ultimoServicio: { id: '22222222-2222-4222-8222-222222222222', nombre: 'Corte clásico' },
};

function configurarBase() {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}/configuracion`, () =>
    json({
      datos: {
        publicada: true,
        activo: true,
        progreso: { completos: 4, total: 4 },
        pasos: [],
      },
    }),
  );
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, nombre: 'Corte Fino', zonaHoraria: 'America/Guayaquil' } }),
  );
  return api;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('T10.31 (D-82): MarcaClienteInsignia en el panel', () => {
  it('pinta las 4 marcas con tokens semánticos y nunca usa rojo primario en Ausencias', () => {
    const { rerender, container } = render(<MarcaClienteInsignia marca={null} />);
    expect(container.firstChild).toBeNull();

    rerender(<MarcaClienteInsignia marca="PRIMERA_VISITA" />);
    expect(screen.getByText('Primera visita')).toBeInTheDocument();

    rerender(<MarcaClienteInsignia marca="FRECUENTE" />);
    expect(screen.getByText('Frecuente')).toBeInTheDocument();

    rerender(<MarcaClienteInsignia marca="VOLVIO" />);
    expect(screen.getByText('Volvió')).toBeInTheDocument();

    rerender(<MarcaClienteInsignia marca="AUSENCIAS" />);
    const insignia = screen.getByTestId('marca-cliente-ausencias');
    expect(insignia).toHaveTextContent('Ausencias');
    expect(insignia).toHaveAttribute('data-variant', 'aviso');
    expect(insignia.className).toContain('text-aviso');
    expect(insignia.className).not.toContain('bg-primario');
    expect(insignia.className).not.toContain('text-primario');
  });
});

describe('T10.31 (D-82): Ficha del cliente (/clientes/:clave)', () => {
  it('muestra historial, gasto aprobado, intervalo y próxima cita sin correo ni CSV', async () => {
    const api = configurarBase();
    api.responder(`GET /barberias/${ID}/clientes/${encodeURIComponent(CLAVE)}`, () =>
      json({ datos: FICHA }),
    );

    renderizarPanel(`/clientes/${encodeURIComponent(CLAVE)}`);

    expect(await screen.findByRole('heading', { name: 'Diego Vera' })).toBeInTheDocument();
    const migas = screen.getByRole('navigation', { name: 'Migas de pan' });
    expect(within(migas).getByRole('link', { name: 'Clientes' })).toHaveAttribute(
      'href',
      '/clientes-inactivos',
    );
    expect(screen.getByText('0991112233')).toBeInTheDocument();
    expect(screen.getByTestId('marca-cliente-frecuente')).toHaveTextContent('Frecuente');
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('$90.00')).toBeInTheDocument();
    expect(screen.getByText('$15.00')).toBeInTheDocument();
    expect(screen.getByText('Cada ~14 días')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver cita' })).toHaveAttribute(
      'href',
      '/agenda/citas/44444444-4444-4444-8444-444444444444',
    );
    expect(screen.queryByText(/csv/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();
  });

  it('muestra estado de no encontrado ante 404 (cliente ajeno o sin historial)', async () => {
    const api = configurarBase();
    api.responder(`GET /barberias/${ID}/clientes/${encodeURIComponent(CLAVE)}`, () =>
      json({ error: { codigo: 'NO_ENCONTRADO', mensaje: 'Cliente no encontrado' } }, 404),
    );

    const { enrutador } = renderizarPanel(`/clientes/${encodeURIComponent(CLAVE)}`);

    expect(
      await screen.findByText('No encontramos historial de este cliente en tu barbería.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Volver a Clientes' }));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/clientes-inactivos'));
  });
});
