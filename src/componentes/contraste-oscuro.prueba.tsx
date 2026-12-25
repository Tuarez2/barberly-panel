// Pruebas de contraste en modo oscuro y accesibilidad del panel (E4B.S, T8.77, identidad-visual.md §2).
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { CasillaTerminos } from './casilla-terminos';
import { MarcoAcceso } from './marco-acceso';
import { SelectorFecha } from './selector-fecha';
import { Button } from './ui/button';
import { Casilla } from './ui/casilla';
import { WordmarkBarlis } from './wordmark-barlis';

describe('Contraste en modo oscuro y tokens (E4B.S, T8.77)', () => {
  it('MarcoAcceso dividido usa bg-velo y degradado from-velo (no tinta) y oculta solo imagen y velo', () => {
    const { container } = render(
      <MemoryRouter>
        <MarcoAcceso
          titulo="Hola de nuevo"
          subtitulo="Entra"
          dividido
          contenidoPortada={<p>Texto editorial</p>}
        >
          <p>Formulario</p>
        </MarcoAcceso>
      </MemoryRouter>,
    );
    const portada = container.querySelector('.portada-acceso');
    expect(portada).not.toBeNull();
    expect(portada).not.toHaveAttribute('aria-hidden');
    expect(portada?.className).toContain('bg-velo');
    expect(portada?.className).not.toContain('bg-tinta');
    expect(portada?.className).toContain('acceso-entrada-foto');
    const imagen = portada?.querySelector('img');
    expect(imagen).toHaveAttribute('aria-hidden', 'true');
    const velo = portada?.querySelector('.bg-gradient-to-t');
    expect(velo).toHaveAttribute('aria-hidden', 'true');
    expect(velo?.className).toContain('from-velo/90');
    expect(velo?.className).not.toContain('from-tinta');
    expect(screen.getByText('Texto editorial')).toBeInTheDocument();
    const tarjeta = container.querySelector('[data-slot="card"]');
    expect(tarjeta?.className).toContain('border-borde-secundario');
    expect(tarjeta?.className).toContain('acceso-entrada-tarjeta');
  });

  it('MarcoAcceso simple conserva border-borde sin animacion ni franja de foto (D-147, T10.327)', () => {
    const { container } = render(
      <MemoryRouter>
        <MarcoAcceso titulo="Recupera tu contraseña" subtitulo="Te enviamos un enlace">
          <p>Formulario</p>
        </MarcoAcceso>
      </MemoryRouter>,
    );
    expect(container.querySelector('.portada-acceso')).toBeNull();
    const tarjeta = container.querySelector('[data-slot="card"]');
    expect(tarjeta?.className).toContain('border-borde');
    expect(tarjeta?.className).not.toContain('border-borde-secundario');
    expect(tarjeta?.className).not.toContain('acceso-entrada-tarjeta');
  });

  it('Button variant="destructive" usa bg-error y text-sobre-error (contraste AA en oscuro)', () => {
    render(<Button variant="destructive">Eliminar</Button>);
    const boton = screen.getByRole('button', { name: 'Eliminar' });
    expect(boton.className).toContain('bg-error');
    expect(boton.className).toContain('text-sobre-error');
    expect(boton.className).not.toContain('text-sobre-primario');
  });

  it('Button variant="link" usa tinta y subrayado permanente sobre tarjeta', () => {
    render(<Button variant="link">Ver detalles</Button>);
    const boton = screen.getByRole('button', { name: 'Ver detalles' });
    expect(boton).toHaveClass('text-tinta', 'underline');
    expect(boton).not.toHaveClass('text-texto-primario');
  });

  it('CasillaTerminos pinta los enlaces legales en text-tinta subrayada y usa borde colorTextoSecundario sin marcar (D-147)', () => {
    render(
      <MemoryRouter>
        <CasillaTerminos marcado={false} alCambiar={vi.fn()} error="Obligatorio" />
        <Casilla aria-label="Otra casilla" />
      </MemoryRouter>,
    );
    const enlaces = screen.getAllByRole('link');
    expect(enlaces.length).toBeGreaterThanOrEqual(2);
    for (const enlace of enlaces) {
      expect(enlace.className).toContain('text-tinta');
      expect(enlace.className).toContain('underline');
      expect(enlace.className).not.toContain('text-texto-primario');
    }
    const [casillaTerminos, otraCasilla] = screen.getAllByRole('checkbox');
    expect(casillaTerminos?.className).toContain('border-texto-secundario');
    expect(casillaTerminos?.className).toContain('aria-invalid:border-error');
    expect(casillaTerminos?.className).toContain('checked:border-tinta');
    expect(casillaTerminos?.className).toContain('focus-visible:outline-tinta');
    expect(casillaTerminos).toHaveAttribute('aria-invalid', 'true');
    expect(otraCasilla?.className).toContain('border-borde');
    expect(otraCasilla?.className).not.toContain('border-texto-secundario');
  });

  it('SelectorFecha usa text-sobre-primario y bg-sobre-primario en el día seleccionado (sin primario-texto)', () => {
    render(
      <SelectorFecha
        aria-label="Fecha"
        value="2026-12-13"
        onChange={vi.fn()}
        zonaHoraria="America/Guayaquil"
        citasPorFecha={{ '2026-12-13': 1 }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fecha' }));
    const seleccionado = screen.getByRole('button', { pressed: true });
    expect(seleccionado.className).toContain('text-sobre-primario');
    expect(seleccionado.className).not.toContain('primario-texto');
    const punto = seleccionado.querySelector('.bg-sobre-primario');
    expect(punto).not.toBeNull();
  });

  it('WordmarkBarlis usa var(--color-texto-primario) para el corte en claro y oscuro (§5, T8.78)', () => {
    const { container } = render(<WordmarkBarlis />);
    const corte = container.querySelector('line');
    expect(corte?.getAttribute('stroke')).toBe('var(--color-texto-primario)');
  });
});
