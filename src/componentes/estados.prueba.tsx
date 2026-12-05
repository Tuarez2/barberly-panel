import { fireEvent, render, screen } from '@testing-library/react';
import { Scissors } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';

describe('EstadoVacio (PNL-01)', () => {
  it('es role status, muestra la linea y ejecuta la accion', () => {
    const alAccion = vi.fn();
    render(
      <EstadoVacio
        icono={Scissors}
        texto="Aun no hay servicios"
        textoAccion="Agregar servicio"
        alAccion={alAccion}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Aun no hay servicios');
    fireEvent.click(screen.getByRole('button', { name: 'Agregar servicio' }));
    expect(alAccion).toHaveBeenCalledTimes(1);
  });

  it('sin accion no muestra boton', () => {
    render(<EstadoVacio icono={Scissors} texto="Nada por aqui" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('EstadoError (PNL-01)', () => {
  it('es role alert y Reintentar llama a la accion', () => {
    const alReintentar = vi.fn();
    render(
      <EstadoError
        mensaje="No se pudo cargar"
        textoReintentar="Reintentar"
        alReintentar={alReintentar}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(alReintentar).toHaveBeenCalledTimes(1);
  });
});
