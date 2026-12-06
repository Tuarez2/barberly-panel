// Datos del panel lateral de la cita (AGE-03, AGE-04, ADM-09): ficha de estilo (D-38), barberos de
// la barbería y disponibilidad por barbero para Reasignar.
import { useQueries, useQuery } from '@tanstack/react-query';

import { pedir } from './cliente';
import type { BarberoBarberia, Disponibilidad, FichaEstilo } from './contrato';

export function useFichaEstilo(citaId: string | null) {
  const id = citaId ?? '';
  return useQuery({
    queryKey: ['citas', id, 'ficha-estilo'] as const,
    queryFn: async ({ signal }) =>
      (
        await pedir<FichaEstilo>(`/citas/${encodeURIComponent(id)}/ficha-estilo`, {
          autenticado: true,
          senal: signal,
        })
      ).datos,
    enabled: citaId !== null,
  });
}

export function useBarberosBarberia(barberiaId: string | null) {
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: ['barberias', id, 'barberos'] as const,
    queryFn: async ({ signal }) =>
      (
        await pedir<BarberoBarberia[]>(`/barberias/${encodeURIComponent(id)}/barberos`, {
          autenticado: true,
          senal: signal,
        })
      ).datos,
    enabled: barberiaId !== null,
  });
}

// Horarios libres de un barbero para un servicio y un día (RES-16, D-67). La clave es la misma de
// useDisponibilidadBarberos: se comparte la caché y una sola invalidación recarga ambas.
export const claveDisponibilidad = (
  barberiaId: string,
  servicioId: string,
  barberoId: string,
  fecha: string,
) => ['barberias', barberiaId, 'disponibilidad', servicioId, barberoId, fecha] as const;

export function useDisponibilidad(
  barberiaId: string | null,
  servicioId: string,
  barberoId: string,
  fecha: string,
) {
  const id = barberiaId ?? '';
  const completo = barberiaId !== null && servicioId !== '' && barberoId !== '' && fecha !== '';
  return useQuery({
    queryKey: claveDisponibilidad(id, servicioId, barberoId, fecha),
    queryFn: async ({ signal }) => {
      const consulta = new URLSearchParams({ servicioId, barberoId, fecha });
      return (
        await pedir<Disponibilidad>(
          `/barberias/${encodeURIComponent(id)}/disponibilidad?${consulta.toString()}`,
          { autenticado: true, senal: signal },
        )
      ).datos;
    },
    enabled: completo,
  });
}

export function useDisponibilidadBarberos(
  barberiaId: string,
  servicioId: string,
  fecha: string,
  barberoIds: string[],
) {
  return useQueries({
    queries: barberoIds.map((barberoId) => ({
      queryKey: ['barberias', barberiaId, 'disponibilidad', servicioId, barberoId, fecha] as const,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const consulta = new URLSearchParams({ servicioId, barberoId, fecha });
        return (
          await pedir<Disponibilidad>(
            `/barberias/${encodeURIComponent(barberiaId)}/disponibilidad?${consulta.toString()}`,
            { autenticado: true, senal: signal },
          )
        ).datos;
      },
    })),
  });
}
