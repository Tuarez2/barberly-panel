import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { pedirFalso } = vi.hoisted(() => ({ pedirFalso: vi.fn() }));

vi.mock('./cliente', () => ({ pedir: pedirFalso }));
vi.mock('@/sesion/barberia-activa', () => ({
  useBarberiaActiva: () => ({ barberiaId: 'b1' }),
}));

import { claveHorarios, guardarHorarios, useGuardarHorarios } from './horarios';

const dias = [
  { diaSemana: 1, horaApertura: '09:00', horaCierre: '18:00', inicioPausa: null, finPausa: null },
];

beforeEach(() => {
  pedirFalso.mockReset();
  pedirFalso.mockResolvedValue({ datos: { horarios: [], citasAfectadas: [] } });
});

describe('guardarHorarios (ADM-05, D-44)', () => {
  it('PUT general sin simular', async () => {
    await guardarHorarios('b1', dias);
    expect(pedirFalso).toHaveBeenCalledWith('/barberias/b1/horarios', {
      metodo: 'PUT',
      cuerpo: { horarios: dias },
      autenticado: true,
    });
  });

  it('simular envia ?simular=true y barberoId viaja en el cuerpo', async () => {
    await guardarHorarios('b1', dias, { barberoId: 'x', simular: true });
    expect(pedirFalso).toHaveBeenCalledWith('/barberias/b1/horarios?simular=true', {
      metodo: 'PUT',
      cuerpo: { barberoId: 'x', horarios: dias },
      autenticado: true,
    });
  });
});

describe('useGuardarHorarios', () => {
  function preparar() {
    const cliente = new QueryClient();
    const invalidar = vi.spyOn(cliente, 'invalidateQueries');
    const envoltorio = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={cliente}>{children}</QueryClientProvider>
    );
    return { invalidar, ...renderHook(() => useGuardarHorarios(), { wrapper: envoltorio }) };
  }

  it('al simular no invalida la cache (ni general ni por barbero)', async () => {
    const { result, invalidar } = preparar();
    result.current.mutate({ horarios: dias, simular: true });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    result.current.mutate({ horarios: dias, barberoId: 'x', simular: true });
    await waitFor(() => expect(pedirFalso).toHaveBeenCalledTimes(2));
    expect(invalidar).not.toHaveBeenCalled();
  });

  it('al guardar de verdad invalida los horarios, la agenda y la disponibilidad', async () => {
    const { result, invalidar } = preparar();
    result.current.mutate({ horarios: dias });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(invalidar).toHaveBeenCalledWith({ queryKey: claveHorarios('b1') });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['barberias', 'b1', 'agenda'] });
    expect(invalidar).toHaveBeenCalledWith({ queryKey: ['barberias', 'b1', 'disponibilidad'] });
  });
});
