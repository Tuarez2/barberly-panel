import { useQuery } from '@tanstack/react-query';

import { pedir } from './cliente';
import type { EntradaPagoSuscripcion, Suscripcion } from './contrato';

export function useSuscripcion(barberiaId: string | null) {
  return useQuery({
    queryKey: ['suscripcion', barberiaId],
    enabled: barberiaId !== null,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) =>
      (
        await pedir<Suscripcion>(`/barberias/${encodeURIComponent(barberiaId!)}/suscripcion`, {
          autenticado: true,
          senal: signal,
        })
      ).datos,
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
