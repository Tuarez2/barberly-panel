// Configuracion y Resumen del propietario (PNL-02, PNL-03, ADM-13): GET /barberias/:id/configuracion
// y /resumen. La clave de la configuracion la comparten el Resumen, /configurar y el menu.
import { type QueryClient, useQuery } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { pedir } from './cliente';
import type { ConfiguracionBarberia, ResumenDia } from './contrato';

export const claveConfiguracion = (barberiaId: string) =>
  ['barberias', barberiaId, 'configuracion'] as const;
export const claveResumen = (barberiaId: string) => ['barberias', barberiaId, 'resumen'] as const;

export async function obtenerConfiguracion(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<ConfiguracionBarberia> {
  const { datos } = await pedir<ConfiguracionBarberia>(`/barberias/${barberiaId}/configuracion`, {
    autenticado: true,
    senal,
  });
  return datos;
}

export async function obtenerResumen(barberiaId: string, senal?: AbortSignal): Promise<ResumenDia> {
  const { datos } = await pedir<ResumenDia>(`/barberias/${barberiaId}/resumen`, {
    autenticado: true,
    senal,
  });
  return datos;
}

export function useConfiguracion(intervalo?: number) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery<ConfiguracionBarberia>({
    queryKey: claveConfiguracion(id),
    refetchInterval: ({ state }) => (state.data?.publicada ? false : intervalo),
    queryFn: ({ signal }) => obtenerConfiguracion(id, signal),
    enabled: barberiaId !== null,
  });
}

export function useResumen() {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveResumen(id),
    queryFn: ({ signal }) => obtenerResumen(id, signal),
    enabled: barberiaId !== null,
  });
}

// Tras guardar en Barberia, Servicios, Horarios o Equipo cambian los pasos (y el Resumen).
export function invalidarPanel(cliente: QueryClient, barberiaId: string): Promise<unknown> {
  return Promise.all([
    cliente.invalidateQueries({ queryKey: claveConfiguracion(barberiaId) }),
    cliente.invalidateQueries({ queryKey: claveResumen(barberiaId) }),
  ]);
}
