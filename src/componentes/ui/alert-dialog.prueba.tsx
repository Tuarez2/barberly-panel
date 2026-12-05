import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/componentes/ui/alert-dialog';

function montar(alConfirmar = vi.fn()) {
  render(
    <AlertDialog>
      <AlertDialogTrigger>Abrir</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancelar cita</AlertDialogTitle>
          <AlertDialogDescription>Se avisara al cliente.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Volver</AlertDialogCancel>
          <AlertDialogAction onClick={alConfirmar}>Cancelar cita</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>,
  );
}

describe('AlertDialog (PNL-01)', () => {
  it('abre con role alertdialog y manda el foco a la accion segura', () => {
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialogo = screen.getByRole('alertdialog', { name: 'Cancelar cita' });
    expect(dialogo).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Volver' })).toHaveFocus();
  });

  it('Escape lo cierra', () => {
    montar();
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('la accion confirma y cierra', () => {
    const alConfirmar = vi.fn();
    montar(alConfirmar);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar cita' }));
    expect(alConfirmar).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
