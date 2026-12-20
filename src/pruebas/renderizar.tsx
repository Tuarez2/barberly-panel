// Monta el panel completo (consultas, sesion y rutas) en una ruta, sin reintentos de red.
import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';

import { crearClienteConsultas } from '@/api/cliente-consultas';
import { Avisos } from '@/componentes/avisos';
import { rutas } from '@/rutas';
import { ProveedorSesion } from '@/sesion/proveedor-sesion';

export function renderizarPanel(ruta = '/') {
  const clienteConsultas = crearClienteConsultas();
  clienteConsultas.setDefaultOptions({
    queries: { ...clienteConsultas.getDefaultOptions().queries, retry: false },
    mutations: { retry: false },
  });
  const enrutador = createMemoryRouter(rutas, { initialEntries: [ruta] });
  const resultado = render(
    <QueryClientProvider client={clienteConsultas}>
      <ProveedorSesion rutaInicial={() => ruta}>
        <RouterProvider router={enrutador} />
        <Avisos />
      </ProveedorSesion>
    </QueryClientProvider>,
  );
  return { ...resultado, enrutador };
}

export const rutaActual = (enrutador: ReturnType<typeof createMemoryRouter>) =>
  enrutador.state.location.pathname;
