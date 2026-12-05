import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { crearClienteConsultas } from '@/api/cliente-consultas';
import { Avisos } from '@/componentes/avisos';
import { rutas } from '@/rutas';
import { ProveedorSesion } from '@/sesion/proveedor-sesion';

export function Aplicacion() {
  const [clienteConsultas] = useState(crearClienteConsultas);
  const [enrutador] = useState(() => createBrowserRouter(rutas));

  return (
    <QueryClientProvider client={clienteConsultas}>
      <ProveedorSesion>
        <RouterProvider router={enrutador} />
        <Avisos />
      </ProveedorSesion>
    </QueryClientProvider>
  );
}
