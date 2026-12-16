import { fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { rutas } from '@/rutas';

const { redesOficialesBarlis } = vi.hoisted(() => ({
  redesOficialesBarlis: {} as { instagram?: string },
}));
vi.mock('@/configuracion/redes-barlis', () => ({ redesOficialesBarlis }));

function abrirPagina() {
  const router = createMemoryRouter(rutas, { initialEntries: ['/para-barberias'] });
  return render(<RouterProvider router={router} />);
}

describe('T7.9 · Página comercial pública', () => {
  it('abre sin proveedor de sesión y conecta con el registro y el panel', () => {
    abrirPagina();

    expect(
      screen.getByRole('heading', { name: 'Menos citas olvidadas. Una agenda más ordenada.' }),
    ).toBeInTheDocument();
    expect(document.title).toBe('Barlis · Reservas y agenda para barberías');
    expect(screen.getByRole('link', { name: 'Entrar al panel' })).toHaveAttribute(
      'href',
      '/iniciar-sesion',
    );
    for (const enlace of screen.getAllByRole('link', { name: 'Empezar prueba Pro' })) {
      expect(enlace).toHaveAttribute('href', '/registro');
    }
    expect(screen.getByRole('link', { name: 'Ver demo' })).toHaveAttribute('href', '#demo');
    expect(screen.queryByRole('navigation', { name: 'Sigue a Barlis' })).toBeNull();
  });

  it('muestra en el pie solo los enlaces oficiales configurados (T10.55)', () => {
    redesOficialesBarlis.instagram = 'https://instagram.com/barlis.ejemplo';
    try {
      abrirPagina();

      const pie = screen.getByRole('contentinfo');
      const redes = within(pie).getByRole('navigation', { name: 'Sigue a Barlis' });
      const enlace = within(redes).getByRole('link', { name: 'Barlis en Instagram' });
      expect(enlace).toHaveAttribute('href', redesOficialesBarlis.instagram);
      expect(enlace).toHaveAttribute('rel', 'noopener noreferrer');
      expect(within(redes).getAllByRole('link')).toHaveLength(1);
    } finally {
      delete redesOficialesBarlis.instagram;
    }
  });

  it('refleja el servicio y la hora elegidos en el ticket y la agenda y permite repetir', () => {
    abrirPagina();

    fireEvent.click(screen.getByRole('radio', { name: /Corte y barba/ }));
    fireEvent.click(screen.getByRole('radio', { name: '12:30' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar cita de ejemplo' }));

    expect(screen.getByRole('heading', { name: 'Cita confirmada' })).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('de las 12:30 ya está en la agenda');
    expect(screen.getByText('Corte y barba · 45 min')).toBeInTheDocument();
    const agenda = screen.getByRole('list', { name: 'Agenda del día' });
    expect(within(agenda).getByText('Corte y barba')).toBeInTheDocument();
    expect(within(agenda).getByText('12:30')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Probar otra reserva' }));

    expect(screen.getByRole('heading', { name: 'Reserva del cliente' })).toHaveFocus();
    expect(within(agenda).queryByText('12:30')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '11:45' })).toBeChecked();
  });

  it('muestra la vista elegida y los límites vigentes de Básico y Pro', () => {
    abrirPagina();

    for (const [rol, imagen] of [
      ['Cliente', /Selección de servicios/],
      ['Barbero', /Vista semanal/],
      ['Propietario', /Catálogo de servicios/],
    ] as const) {
      fireEvent.mouseDown(screen.getByRole('tab', { name: rol }), { button: 0, ctrlKey: false });
      expect(within(screen.getByRole('tabpanel')).getByRole('img', { name: imagen })).toBeVisible();
    }
    expect(screen.getByText('Hasta 3 barberos activos')).toBeVisible();
    expect(screen.getByText('Hasta 10 barberos activos')).toBeVisible();
  });
});
