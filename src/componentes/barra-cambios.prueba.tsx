import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { BarraCambios, ConfirmarSalida, useCambiosSinGuardar } from '@/componentes/barra-cambios';

function Pagina() {
  const [cambios, setCambios] = useState(false);
  const bloqueador = useCambiosSinGuardar(cambios);
  return (
    <div>
      <button onClick={() => setCambios(true)}>Editar</button>
      <button onClick={() => setCambios(false)}>Guardado</button>
      <Link to="/otra">Ir</Link>
      <BarraCambios
        hayCambios={cambios}
        texto="Cambios sin guardar"
        textoDescartar="Descartar"
        textoGuardar="Guardar"
        alDescartar={() => setCambios(false)}
        alGuardar={() => setCambios(false)}
      />
      <ConfirmarSalida
        bloqueador={bloqueador}
        titulo="Salir sin guardar"
        descripcion="Se perderan los cambios."
        textoQuedarse="Quedarme"
        textoSalir="Salir"
      />
    </div>
  );
}

function montar() {
  const enrutador = createMemoryRouter(
    [
      { path: '/', element: <Pagina /> },
      { path: '/otra', element: <p>Otra pagina</p> },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={enrutador} />);
  return enrutador;
}

describe('BarraCambios y useCambiosSinGuardar (PNL-01)', () => {
  it('la barra solo aparece con cambios y Descartar la quita', () => {
    montar();
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();
  });

  it('beforeunload se registra solo con cambios y se quita al guardar', () => {
    const agregar = vi.spyOn(window, 'addEventListener');
    const quitar = vi.spyOn(window, 'removeEventListener');
    montar();
    const registros = () => agregar.mock.calls.filter(([t]) => t === 'beforeunload').length;
    const bajas = () => quitar.mock.calls.filter(([t]) => t === 'beforeunload').length;
    expect(registros()).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(registros()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Guardado' }));
    expect(bajas()).toBe(1);
  });

  it('sin cambios navega libre; con cambios pide confirmar y Quedarme se queda', async () => {
    const enrutador = montar();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.click(screen.getByRole('link', { name: 'Ir' }));
    expect(await screen.findByRole('alertdialog', { name: 'Salir sin guardar' })).toBeVisible();
    expect(enrutador.state.location.pathname).toBe('/');
    fireEvent.click(screen.getByRole('button', { name: 'Quedarme' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(enrutador.state.location.pathname).toBe('/');
  });

  it('Salir confirma y navega', async () => {
    const enrutador = montar();
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    fireEvent.click(screen.getByRole('link', { name: 'Ir' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Salir' }));
    expect(await screen.findByText('Otra pagina')).toBeInTheDocument();
    expect(enrutador.state.location.pathname).toBe('/otra');
  });
});
