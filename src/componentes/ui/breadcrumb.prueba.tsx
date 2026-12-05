import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/componentes/ui/breadcrumb';

describe('Breadcrumb (PNL-01)', () => {
  it('es una navegacion con nombre y marca el ultimo con aria-current', () => {
    render(
      <Breadcrumb etiqueta="Ruta">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="/servicios">Servicios</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Corte</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>,
    );
    expect(screen.getByRole('navigation', { name: 'Ruta' })).toBeInTheDocument();
    expect(screen.getByText('Corte')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Servicios' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('link', { name: 'Corte' })).not.toBeInTheDocument();
  });
});
