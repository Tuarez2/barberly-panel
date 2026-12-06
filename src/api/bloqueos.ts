// Bloqueos y cierres del panel (ADM-07, AGE-08, AGE-09, RN-26, D-42): lista de próximos cierres,
// crear y quitar. barberoId nulo = toda la barbería. Crear con citas activas responde
// HORARIO_OCUPADO con las citas en `detalles` (el panel no revisa la agenda antes).
import { type QueryClient, useMutation, useQueries, useQueryClient } from '@tanstack/react-query';

import { pedir } from './cliente';
import type { Bloqueo, CrearBloqueo, MetaPaginacion } from './contrato';

export const LIMITE_BLOQUEOS = 10;
// Vista «Barbería»: se filtra en el cliente, así que se pide el máximo por página (API: 50).
export const LIMITE_BLOQUEOS_MAXIMO = 50;

export interface FiltrosBloqueos {
  // Fecha local AAAA-MM-DD de la barbería: cierres que tocan desde ese día en adelante.
  desde: string;
  barberoId?: string;
  pagina: number;
  limite?: number;
}

export interface PaginaBloqueos {
  datos: Bloqueo[];
  meta: MetaPaginacion;
}

export const claveBloqueos = (barberiaId: string) => ['barberias', barberiaId, 'bloqueos'] as const;

const base = (barberiaId: string) => `/barberias/${encodeURIComponent(barberiaId)}/bloqueos`;

export async function listarBloqueos(
  barberiaId: string,
  filtros: FiltrosBloqueos,
  senal?: AbortSignal,
): Promise<PaginaBloqueos> {
  const consulta = new URLSearchParams({
    desde: filtros.desde,
    pagina: String(filtros.pagina),
    limite: String(filtros.limite ?? LIMITE_BLOQUEOS),
  });
  if (filtros.barberoId) consulta.set('barberoId', filtros.barberoId);
  const respuesta = await pedir<Bloqueo[]>(`${base(barberiaId)}?${consulta.toString()}`, {
    autenticado: true,
    senal,
  });
  return {
    datos: respuesta.datos,
    meta: respuesta.meta ?? {
      pagina: filtros.pagina,
      limite: filtros.limite ?? LIMITE_BLOQUEOS,
      total: respuesta.datos.length,
    },
  };
}

// Páginas 1..N de una consulta (para «Cargar más»); una sola página es el caso normal.
export function useBloqueos(
  barberiaId: string | null,
  filtros: Omit<FiltrosBloqueos, 'pagina'> | null,
  paginas: number[],
) {
  const id = barberiaId ?? '';
  return useQueries({
    queries: paginas.map((pagina) => {
      const completos = filtros ? { ...filtros, pagina } : null;
      return {
        queryKey: [...claveBloqueos(id), completos] as const,
        queryFn: ({ signal }: { signal: AbortSignal }) =>
          listarBloqueos(id, completos as FiltrosBloqueos, signal),
        enabled: barberiaId !== null && completos !== null,
      };
    }),
  });
}

export async function crearBloqueo(barberiaId: string, entrada: CrearBloqueo): Promise<Bloqueo> {
  const { datos } = await pedir<Bloqueo>(base(barberiaId), {
    metodo: 'POST',
    cuerpo: entrada,
    autenticado: true,
  });
  return datos;
}

export async function quitarBloqueo(barberiaId: string, bloqueoId: string): Promise<void> {
  await pedir<void>(`${base(barberiaId)}/${encodeURIComponent(bloqueoId)}`, {
    metodo: 'DELETE',
    autenticado: true,
  });
}

// Un bloqueo cambia la lista, la agenda (bloqueos y huecos) y la disponibilidad.
export function invalidarBloqueos(cliente: QueryClient, barberiaId: string): Promise<unknown> {
  return Promise.all([
    cliente.invalidateQueries({ queryKey: claveBloqueos(barberiaId) }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'agenda'] }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'disponibilidad'] }),
  ]);
}

export function useCrearBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (entrada: CrearBloqueo) => crearBloqueo(barberiaId, entrada),
    onSuccess: () => invalidarBloqueos(cliente, barberiaId),
  });
}

export function useQuitarBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (bloqueoId: string) => quitarBloqueo(barberiaId, bloqueoId),
    onSuccess: () => invalidarBloqueos(cliente, barberiaId),
  });
}
