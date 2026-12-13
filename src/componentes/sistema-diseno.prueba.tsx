import { fireEvent, render, screen } from '@testing-library/react';
import { Calendar } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { Chip } from '@/componentes/chip';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { FilaOpcion } from '@/componentes/fila-opcion';
import { Button } from '@/componentes/ui/button';

describe('E4B.N: componentes base del panel', () => {
  it('Button por defecto tiene altura mínima de 48 px y transición con tokens', () => {
    render(<Button>Guardar</Button>);
    const boton = screen.getByRole('button', { name: 'Guardar' });
    expect(boton.className).toContain('min-h-12');
    expect(boton.className).toContain('duration-(--duracion-rapida)');
    expect(boton.className).toContain('ease-(--curva-salida)');
  });

  it('Chip anuncia estado aria-pressed y dispara alPresionar', () => {
    const alPresionar = vi.fn();
    render(<Chip etiqueta="Confirmadas" seleccionado alPresionar={alPresionar} />);

    const chip = screen.getByRole('button', { name: 'Confirmadas' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(chip);
    expect(alPresionar).toHaveBeenCalledTimes(1);
  });

  it('FilaOpcion muestra etiqueta, descripción, valor y responde al clic', () => {
    const alPresionar = vi.fn();
    render(
      <FilaOpcion
        primera
        icono={Calendar}
        etiqueta="Horarios"
        descripcion="Configura los días de atención"
        valor="Lun–Sáb"
        alPresionar={alPresionar}
      />,
    );

    const fila = screen.getByRole('button', { name: /Horarios/ });
    expect(fila).toHaveTextContent('Configura los días de atención');
    expect(fila).toHaveTextContent('Lun–Sáb');
    fireEvent.click(fila);
    expect(alPresionar).toHaveBeenCalledTimes(1);
  });

  it('EstadoVacio permite acción secundaria (outline) para no duplicar botones primarios', () => {
    render(
      <EstadoVacio
        icono={Calendar}
        texto="Sin barberos"
        textoAccion="Invitar barbero"
        alAccion={vi.fn()}
        varianteAccion="outline"
      />,
    );

    const boton = screen.getByRole('button', { name: 'Invitar barbero' });
    expect(boton).toHaveAttribute('data-variant', 'outline');
  });
});
