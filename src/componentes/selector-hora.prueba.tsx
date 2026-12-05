import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { horasDisponibles, SelectorHora } from '@/componentes/selector-hora';

function Caso({ inicial }: { inicial?: string }) {
  const [hora, setHora] = useState<string | undefined>(inicial);
  return (
    <SelectorHora aria-label="Abre" value={hora} onChange={setHora} desde="09:00" hasta="10:00" />
  );
}

describe('SelectorHora (RN-10)', () => {
  it('genera bloques de 15 minutos y respeta paso', () => {
    expect(horasDisponibles('09:00', '10:00', 15)).toEqual([
      '09:00',
      '09:15',
      '09:30',
      '09:45',
      '10:00',
    ]);
    expect(horasDisponibles('09:00', '10:00', 30)).toEqual(['09:00', '09:30', '10:00']);
  });

  it('abre la lista al enfocar y elige con clic', () => {
    render(<Caso />);
    const campo = screen.getByRole('combobox', { name: 'Abre' });
    fireEvent.focus(campo);
    expect(screen.getAllByRole('option')).toHaveLength(5);
    fireEvent.mouseDown(screen.getByRole('option', { name: '09:30' }));
    expect(campo).toHaveValue('09:30');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('teclado: flechas mueven, Enter elige y Escape cierra', () => {
    render(<Caso inicial="09:15" />);
    const campo = screen.getByRole('combobox');
    fireEvent.focus(campo);
    fireEvent.keyDown(campo, { key: 'ArrowDown' });
    fireEvent.keyDown(campo, { key: 'ArrowDown' });
    fireEvent.keyDown(campo, { key: 'ArrowUp' });
    fireEvent.keyDown(campo, { key: 'Enter' });
    expect(campo).toHaveValue('09:30');
    fireEvent.keyDown(campo, { key: 'ArrowDown' });
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(campo, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('acepta escribir una hora valida y descarta una fuera de la rejilla', () => {
    render(<Caso inicial="09:00" />);
    const campo = screen.getByRole('combobox');
    fireEvent.change(campo, { target: { value: '9:45' } });
    fireEvent.blur(campo);
    expect(campo).toHaveValue('09:45');
    fireEvent.change(campo, { target: { value: '09:50' } });
    fireEvent.blur(campo);
    expect(campo).toHaveValue('09:45');
  });
});
