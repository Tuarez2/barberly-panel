import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { CampoNumero } from '@/componentes/campo-numero';

function Caso({ inicial = 30, min = 15, max = 60, paso = 15 }) {
  const [valor, setValor] = useState<number | undefined>(inicial);
  return (
    <CampoNumero
      aria-label="Duracion"
      value={valor}
      onChange={setValor}
      min={min}
      max={max}
      paso={paso}
      unidad="min"
      etiquetaMenos="Reducir"
      etiquetaMas="Aumentar"
    />
  );
}

describe('CampoNumero (PNL-01)', () => {
  it('muestra la unidad y cambia por paso con - y +', () => {
    render(<Caso />);
    const campo = screen.getByRole('spinbutton', { name: 'Duracion' });
    expect(screen.getByText('min')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar' }));
    expect(campo).toHaveValue('45');
    fireEvent.click(screen.getByRole('button', { name: 'Reducir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reducir' }));
    expect(campo).toHaveValue('15');
  });

  it('deshabilita - en el minimo y + en el maximo', () => {
    const { unmount } = render(<Caso inicial={15} />);
    expect(screen.getByRole('button', { name: 'Reducir' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Aumentar' })).toBeEnabled();
    unmount();
    render(<Caso inicial={60} />);
    expect(screen.getByRole('button', { name: 'Aumentar' })).toBeDisabled();
  });

  it('las flechas arriba y abajo cambian por paso sin pasar de los limites', () => {
    render(<Caso inicial={45} />);
    const campo = screen.getByRole('spinbutton');
    fireEvent.keyDown(campo, { key: 'ArrowUp' });
    expect(campo).toHaveValue('60');
    fireEvent.keyDown(campo, { key: 'ArrowUp' });
    expect(campo).toHaveValue('60');
    fireEvent.keyDown(campo, { key: 'ArrowDown' });
    expect(campo).toHaveValue('45');
  });

  it('al escribir un valor fuera de rango lo ajusta al salir', () => {
    render(<Caso />);
    const campo = screen.getByRole('spinbutton');
    fireEvent.change(campo, { target: { value: '500' } });
    fireEvent.blur(campo);
    expect(campo).toHaveValue('60');
  });

  it('expone aria-valuemin, aria-valuemax y aria-invalid', () => {
    render(
      <CampoNumero
        aria-label="Dias"
        aria-invalid
        value={3}
        onChange={() => {}}
        min={1}
        max={30}
        etiquetaMenos="Menos"
        etiquetaMas="Mas"
      />,
    );
    const campo = screen.getByRole('spinbutton', { name: 'Dias' });
    expect(campo).toHaveAttribute('aria-valuemin', '1');
    expect(campo).toHaveAttribute('aria-valuemax', '30');
    expect(campo).toHaveAttribute('aria-valuenow', '3');
    expect(campo).toHaveAttribute('aria-invalid', 'true');
  });
});
