import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { rutas } from '@/rutas';

describe('Pantalla inicial (T1.18)', () => {
  it('muestra la bienvenida del panel en la ruta /', async () => {
    render(<RouterProvider router={createMemoryRouter(rutas, { initialEntries: ['/'] })} />);

    const titulo = await screen.findByRole('heading', { level: 1, name: 'Barberly' });
    expect(titulo).toHaveClass('titulo-grande', 'text-tinta');
    expect(screen.getByText('Panel del propietario')).toHaveClass('etiqueta');
  });
});
