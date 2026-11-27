import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { crearClienteConsultas } from '@/api/cliente-consultas';
import { rutas } from '@/rutas';

export function Aplicacion() {
  const [clienteConsultas] = useState(crearClienteConsultas);
  const [enrutador] = useState(() => createBrowserRouter(rutas));

  return (
    <QueryClientProvider client={clienteConsultas}>
      <RouterProvider router={enrutador} />
    </QueryClientProvider>
  );
}
