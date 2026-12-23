// Portafolio de trabajos de un barbero en Gestion (E4D.F, T10.26, D-74): rol P (moderacion).
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { pedir } from './cliente';
import {
  type CodigoEstiloCorte,
  ESTILOS_CORTE,
  type FotoPortafolio,
  LIMITE_PORTAFOLIO_DEFECTO,
  type RespuestaPortafolio,
} from './contrato';

const NOMBRES_ESTILOS = new Map<CodigoEstiloCorte, string>(
  ESTILOS_CORTE.map((estilo) => [estilo.codigo, estilo.nombre]),
);

export function nombreEstiloCorte(codigo: CodigoEstiloCorte): string {
  return NOMBRES_ESTILOS.get(codigo) ?? codigo;
}

export const clavePortafolioRaiz = (barberiaId: string, perfilId: string) =>
  ['barberias', barberiaId, 'barberos', perfilId, 'portafolio'] as const;

export const clavePortafolio = (
  barberiaId: string,
  perfilId: string,
  estilo?: CodigoEstiloCorte,
) =>
  estilo
    ? (['barberias', barberiaId, 'barberos', perfilId, 'portafolio', { estilo }] as const)
    : clavePortafolioRaiz(barberiaId, perfilId);

// GET /barberias/:id/barberos/:perfilId/portafolio?estilo=&cursor=&limite= (autenticado para que
// el propietario ACTIVO vea tambien barberias sin publicar, barberos inactivos y el respaldo de
// consentimiento).
export async function listarPortafolioBarbero(
  barberiaId: string,
  perfilId: string,
  opciones: {
    estilo?: CodigoEstiloCorte;
    cursor?: string;
    limite?: number;
    senal?: AbortSignal;
  } = {},
): Promise<RespuestaPortafolio> {
  const parametros = new URLSearchParams();
  if (opciones.estilo) parametros.set('estilo', opciones.estilo);
  if (opciones.cursor) parametros.set('cursor', opciones.cursor);
  if (opciones.limite) parametros.set('limite', String(opciones.limite));
  const consulta = parametros.toString();
  const ruta = `/barberias/${barberiaId}/barberos/${perfilId}/portafolio${consulta ? `?${consulta}` : ''}`;
  const respuesta = (await pedir<FotoPortafolio[]>(ruta, {
    autenticado: true,
    senal: opciones.senal,
  })) as unknown as Partial<RespuestaPortafolio> & { datos: FotoPortafolio[] };

  return {
    datos: respuesta.datos,
    meta: {
      total: respuesta.meta?.total ?? respuesta.datos.length,
      estilosConFotos: respuesta.meta?.estilosConFotos ?? [],
      siguienteCursor: respuesta.meta?.siguienteCursor ?? null,
    },
  };
}

// DELETE /barberias/:id/portafolio/:fotoId → 204 (propietario ACTIVO de la barberia).
export async function eliminarFotoPortafolio(barberiaId: string, fotoId: string): Promise<void> {
  await pedir<void>(`/barberias/${barberiaId}/portafolio/${fotoId}`, {
    metodo: 'DELETE',
    autenticado: true,
  });
}

export function usePortafolioBarbero(
  barberiaId: string,
  perfilId: string,
  estilo?: CodigoEstiloCorte,
) {
  return useInfiniteQuery({
    queryKey: clavePortafolio(barberiaId, perfilId, estilo),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      listarPortafolioBarbero(barberiaId, perfilId, {
        estilo,
        cursor: pageParam,
        limite: LIMITE_PORTAFOLIO_DEFECTO,
        senal: signal,
      }),
    getNextPageParam: (ultima) => ultima.meta.siguienteCursor ?? undefined,
    enabled: barberiaId.length > 0 && perfilId.length > 0,
  });
}

export function useEliminarFotoPortafolio(barberiaId: string, perfilId: string) {
  const clienteConsultas = useQueryClient();
  return useMutation({
    mutationFn: (fotoId: string) => eliminarFotoPortafolio(barberiaId, fotoId),
    onSuccess: async () => {
      await clienteConsultas.invalidateQueries({
        queryKey: clavePortafolioRaiz(barberiaId, perfilId),
      });
    },
  });
}
