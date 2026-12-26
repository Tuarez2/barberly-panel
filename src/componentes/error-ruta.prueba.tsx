// Pantalla de error propia (D-156): reemplaza el error técnico de React Router tanto en el panel
// como en las páginas de acceso, sin detalles técnicos.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { MarcoPanel } from '@/componentes/marco-panel';
import { ErrorRuta, ErrorRutaPanel } from '@/componentes/error-ruta';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { rutas } from '@/rutas';
import { ProveedorSesion } from '@/sesion/proveedor-sesion';

function RutaQueFalla(): null {
  throw new Error('DETALLE_TECNICO_SECRETO_98765');
}

function encontrarRutaPorComponente(
  lista: RouteObject[],
  componente: unknown,
): RouteObject | undefined {
  for (const r of lista) {
    if (r.Component === componente) return r;
    if (r.children) {
      const encontrada = encontrarRutaPorComponente(r.children, componente);
      if (encontrada) return encontrada;
    }
  }
  return undefined;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ErrorRuta (D-156)', () => {
  it('en rutas de acceso o públicas muestra marca Barlis, Algo salió mal, Reintentar e Ir al Resumen sin detalles técnicos', async () => {
    const spyError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const alReintentar = vi.fn();
    const enrutador = createMemoryRouter(
      [
        {
          ErrorBoundary: () => <ErrorRuta alReintentar={alReintentar} />,
          children: [
            { path: '/fallo', Component: RutaQueFalla },
            { path: '/resumen', Component: () => <div>Resumen cargado</div> },
          ],
        },
      ],
      { initialEntries: ['/fallo'] },
    );

    render(<RouterProvider router={enrutador} />);

    const alerta = await screen.findByTestId('pantalla-error-ruta');
    expect(alerta).toHaveAttribute('role', 'alert');
    expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeInTheDocument();
    expect(screen.getByLabelText('Barlis')).toBeInTheDocument();
    expect(screen.queryByText(/DETALLE_TECNICO_SECRETO_98765/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(alReintentar).toHaveBeenCalledTimes(1);

    const enlaceResumen = screen.getByRole('link', { name: 'Ir al Resumen' });
    expect(enlaceResumen).toHaveAttribute('href', '/resumen');
    fireEvent.click(enlaceResumen);
    expect(await screen.findByText('Resumen cargado')).toBeInTheDocument();
    spyError.mockRestore();
  });

  it('dentro de MarcoPanel conserva el menú lateral y oculta los detalles técnicos del error', async () => {
    const spyError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
    const id = corteFino.barberia.id;
    const api = conSesionGuardada(perfilCon([corteFino]));
    api.responder(`GET /barberias/${id}/configuracion`, () =>
      json({
        datos: {
          publicada: true,
          visibleParaClientes: true,
          fechaRegresoEn: null,
          activo: true,
          progreso: { completos: 4, total: 4 },
          pasos: [],
        },
      }),
    );

    const clienteConsultas = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
    });
    const enrutador = createMemoryRouter(
      [
        {
          Component: MarcoPanel,
          children: [
            {
              ErrorBoundary: ErrorRutaPanel,
              children: [{ path: '/fallo-panel', Component: RutaQueFalla }],
            },
          ],
        },
      ],
      { initialEntries: ['/fallo-panel'] },
    );

    render(
      <QueryClientProvider client={clienteConsultas}>
        <ProveedorSesion rutaInicial={() => '/fallo-panel'}>
          <RouterProvider router={enrutador} />
        </ProveedorSesion>
      </QueryClientProvider>,
    );

    expect(await screen.findByTestId('pantalla-error-ruta')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Algo salió mal' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Menú del panel' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al Resumen' })).toHaveAttribute('href', '/resumen');
    expect(screen.queryByText(/DETALLE_TECNICO_SECRETO_98765/)).not.toBeInTheDocument();
    spyError.mockRestore();
  });

  it('el árbol real de rutas define ErrorBoundary en la raíz y dentro de MarcoPanel', () => {
    expect(rutas[0]?.ErrorBoundary).toBe(ErrorRuta);
    const marco = encontrarRutaPorComponente(rutas, MarcoPanel);
    expect(marco?.children?.[0]?.ErrorBoundary).toBe(ErrorRutaPanel);
  });
});
