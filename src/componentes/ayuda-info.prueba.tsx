import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { AyudaInfo } from '@/componentes/ayuda-info';

function mostrar() {
  render(<AyudaInfo aria-label="Ayuda sobre el anticipo">Texto de ayuda</AyudaInfo>);
  return screen.getByRole('button', { name: 'Ayuda sobre el anticipo' });
}

describe('AyudaInfo (PNL-01)', () => {
  it('tiene aria-label, es un boton enfocable y su icono esta oculto', () => {
    const boton = mostrar();
    boton.focus();
    expect(boton).toHaveFocus();
    expect(boton.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByText('Texto de ayuda')).not.toBeInTheDocument();
  });

  it('Enter abre la ayuda y Escape la cierra', () => {
    const boton = mostrar();
    fireEvent.keyDown(boton, { key: 'Enter' });
    expect(screen.getByText('Texto de ayuda')).toBeInTheDocument();
    fireEvent.keyDown(screen.getByText('Texto de ayuda'), { key: 'Escape' });
    expect(screen.queryByText('Texto de ayuda')).not.toBeInTheDocument();
  });

  it('Espacio abre la ayuda', () => {
    const boton = mostrar();
    fireEvent.keyDown(boton, { key: ' ' });
    expect(screen.getByText('Texto de ayuda')).toBeInTheDocument();
  });

  it('el clic o toque abre la ayuda sin depender del hover', () => {
    const boton = mostrar();
    fireEvent.click(boton);
    expect(screen.getByText('Texto de ayuda')).toBeInTheDocument();
  });
});
