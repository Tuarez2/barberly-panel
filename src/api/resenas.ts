// Reseñas de la barberia y reportes del propietario (E4B.F, T8.17, D-57, RN-RES-C).
import { useMutation, useQuery } from '@tanstack/react-query';

import { pedir } from './cliente';
import { LIMITE_RESENAS_DEFECTO, type ReporteResena, type RespuestaResenas } from './contrato';

export const claveResenasBarberia = (barberiaId: string, pagina: number) =>
  ['barberia', barberiaId, 'resenas', pagina] as const;

export async function listarResenasBarberia(
  barberiaId: string,
  pagina = 1,
  limite = LIMITE_RESENAS_DEFECTO,
  senal?: AbortSignal,
): Promise<RespuestaResenas> {
  const consulta = new URLSearchParams({
    pagina: String(pagina),
    limite: String(limite),
  }).toString();
  const respuesta = await pedir<RespuestaResenas['datos']>(
    `/barberias/${encodeURIComponent(barberiaId)}/resenas?${consulta}`,
    { autenticado: true, senal },
  );
  const meta = (respuesta as unknown as RespuestaResenas).meta;
  return {
    datos: respuesta.datos,
    meta: meta ?? {
      pagina,
      limite,
      total: respuesta.datos.length,
      promedio: '0.00',
      totalResenas: respuesta.datos.length,
      distribucion: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
      porBarbero: [],
    },
  };
}

export async function reportarResena(
  barberiaId: string,
  resenaId: string,
  motivo: string,
): Promise<ReporteResena> {
  const { datos } = await pedir<ReporteResena>(
    `/barberias/${encodeURIComponent(barberiaId)}/resenas/${encodeURIComponent(resenaId)}/reportar`,
    {
      metodo: 'POST',
      cuerpo: { motivo },
      autenticado: true,
    },
  );
  return datos;
}

export function useResenasBarberia(barberiaId: string | null, pagina: number) {
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveResenasBarberia(id, pagina),
    queryFn: ({ signal }) => listarResenasBarberia(id, pagina, LIMITE_RESENAS_DEFECTO, signal),
    enabled: barberiaId !== null,
  });
}

export function useReportarResena(barberiaId: string) {
  return useMutation({
    mutationFn: ({ resenaId, motivo }: { resenaId: string; motivo: string }) =>
      reportarResena(barberiaId, resenaId, motivo),
  });
}
