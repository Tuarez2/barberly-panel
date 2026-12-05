import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Badge } from '@/componentes/ui/badge';

describe('Badge (PNL-01)', () => {
  it('es neutra por defecto y usa radio total', () => {
    render(<Badge>Nueva</Badge>);
    const insignia = screen.getByText('Nueva');
    expect(insignia).toHaveAttribute('data-variant', 'neutra');
    expect(insignia).toHaveClass('rounded-total');
  });

  it.each([
    ['exito', 'text-exito'],
    ['aviso', 'text-aviso'],
    ['error', 'text-error'],
    ['acento', 'text-acento-texto'],
  ] as const)('variante %s usa su token', (variante, clase) => {
    render(<Badge variant={variante}>Estado</Badge>);
    const insignia = screen.getByText('Estado');
    expect(insignia).toHaveAttribute('data-variant', variante);
    expect(insignia).toHaveClass(clase);
  });
});
