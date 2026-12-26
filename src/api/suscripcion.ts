import { useQuery, useQueryClient } from '@tanstack/react-query';

import { invalidarAgendaYDisponibilidad } from './citas';
import { pedir } from './cliente';
import type { EntradaPagoSuscripcion, Suscripcion } from './contrato';

function apagoBarberos(previos: Suscripcion, actuales: Suscripcion): boolean {
  if (!Array.isArray(previos.barberos) || !Array.isArray(actuales.barberos)) return false;
  const vigentes = new Set(actuales.barberos.map((barbero) => barbero.id));
  return previos.barberos.some((barbero) => !vigentes.has(barbero.id));
}

export function useSuscripcion(barberiaId: string | null) {
  const cliente = useQueryClient();
  return useQuery({
    queryKey: ['suscripcion', barberiaId],
    enabled: barberiaId !== null,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      const previos = cliente.getQueryData<Suscripcion>(['suscripcion', barberiaId]);
      const { datos } = await pedir<Suscripcion>(
        `/barberias/${encodeURIComponent(barberiaId!)}/suscripcion`,
        { autenticado: true, senal: signal },
      );
      if (previos && apagoBarberos(previos, datos)) {
        void invalidarAgendaYDisponibilidad(cliente, barberiaId!);
      }
      return datos;
    },
  });
}

export async function prepararPagoSuscripcion(barberiaId: string, cuerpo: EntradaPagoSuscripcion) {
  return (
    await pedir<{ url: string }>(`/barberias/${encodeURIComponent(barberiaId)}/suscripcion/pago`, {
      autenticado: true,
      metodo: 'POST',
      cuerpo,
    })
  ).datos.url;
}
