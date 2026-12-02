// Consultas de Gestion (ADM-01, D-07): el detalle de la barberia activa, compartido por Gestion y
// Datos de la barberia.
import { useQuery } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { claveBarberia, obtenerBarberia } from './barberias';

export function useBarberiaGestion() {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveBarberia(id),
    queryFn: ({ signal }) => obtenerBarberia(id, signal),
    enabled: barberiaId !== null,
  });
}
