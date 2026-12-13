import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from '@/componentes/ui/switch';

describe('Switch (PNL-01)', () => {
  it('expone role switch y aria-checked, y alterna con clic', () => {
    const alCambiar = vi.fn();
    render(<Switch aria-label="Abierto" onCheckedChange={alCambiar} />);
    const interruptor = screen.getByRole('switch', { name: 'Abierto' });
    expect(interruptor).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(interruptor);
    expect(interruptor).toHaveAttribute('aria-checked', 'true');
    expect(alCambiar).toHaveBeenCalledWith(true);
  });

  it('es enfocable y Espacio lo alterna (clic nativo del boton)', () => {
    render(<Switch aria-label="Pausa" defaultChecked />);
    const interruptor = screen.getByRole('switch', { name: 'Pausa' });
    interruptor.focus();
    expect(interruptor).toHaveFocus();
    expect(interruptor).toHaveAttribute('aria-checked', 'true');
    // Espacio y Enter sobre un button disparan click; jsdom no lo simula, se emula.
    fireEvent.click(interruptor);
    expect(interruptor).toHaveAttribute('aria-checked', 'false');
  });

  it('deshabilitado no cambia y encendido usa tinta en lugar de rojo (T8.64)', () => {
    render(<Switch aria-label="Activo" disabled />);
    const interruptor = screen.getByRole('switch', { name: 'Activo' });
    fireEvent.click(interruptor);
    expect(interruptor).toHaveAttribute('aria-checked', 'false');
    expect(interruptor).toBeDisabled();
    expect(interruptor).toHaveClass('data-[state=checked]:bg-tinta');
    expect(interruptor).not.toHaveClass('data-[state=checked]:bg-primario');
  });
});
