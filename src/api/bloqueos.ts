// Bloqueos y cierres del panel (ADM-07, AGE-08, AGE-09, RN-26, D-42, D-80): lista de próximos
// cierres, crear, editar y quitar, y los pendientes de aprobación (aprobar o rechazar). barberoId
// nulo = toda la barbería. Crear o editar con citas activas responde HORARIO_OCUPADO con las citas
// en `detalles` (el panel no revisa la agenda antes).
import {
  type QueryClient,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { ErrorApi, pedir } from './cliente';
import type { Bloqueo, CrearBloqueo, EditarBloqueo, MetaPaginacion } from './contrato';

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
export const clavePendientes = (barberiaId: string) =>
  [...claveBloqueos(barberiaId), 'pendientes'] as const;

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

// D-80: bloqueos de los barberos que esperan aprobación (todos, sin rango de fechas). El menú, el
// Resumen y Horarios y cierres comparten esta consulta; el contador sale de meta.total.
export const LIMITE_PENDIENTES = LIMITE_BLOQUEOS_MAXIMO;

export async function listarPendientes(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<PaginaBloqueos> {
  const consulta = new URLSearchParams({
    estado: 'PENDIENTE',
    pagina: '1',
    limite: String(LIMITE_PENDIENTES),
  });
  const respuesta = await pedir<Bloqueo[]>(`${base(barberiaId)}?${consulta.toString()}`, {
    autenticado: true,
    senal,
  });
  return {
    datos: respuesta.datos,
    meta: respuesta.meta ?? { pagina: 1, limite: LIMITE_PENDIENTES, total: respuesta.datos.length },
  };
}

export interface Pendientes {
  datos: Bloqueo[];
  // Total en la API (puede pasar de LIMITE_PENDIENTES).
  total: number;
}

// Se quedan solo los PENDIENTE por si la respuesta trae otros (no debería).
export function usePendientes(barberiaId: string | null) {
  return useQuery({
    queryKey: clavePendientes(barberiaId ?? ''),
    queryFn: async ({ signal }): Promise<Pendientes> => {
      const { datos, meta } = await listarPendientes(barberiaId ?? '', signal);
      const pendientes = datos.filter((bloqueo) => bloqueo.estado === 'PENDIENTE');
      return {
        datos: pendientes,
        total: Math.max(pendientes.length, meta.total - (datos.length - pendientes.length)),
      };
    },
    enabled: barberiaId !== null,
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

export async function editarBloqueo(
  barberiaId: string,
  bloqueoId: string,
  entrada: EditarBloqueo,
): Promise<Bloqueo> {
  const { datos } = await pedir<Bloqueo>(`${base(barberiaId)}/${encodeURIComponent(bloqueoId)}`, {
    metodo: 'PATCH',
    cuerpo: entrada,
    autenticado: true,
  });
  return datos;
}

export async function aprobarBloqueo(barberiaId: string, bloqueoId: string): Promise<Bloqueo> {
  const { datos } = await pedir<Bloqueo>(
    `${base(barberiaId)}/${encodeURIComponent(bloqueoId)}/aprobar`,
    { metodo: 'POST', autenticado: true },
  );
  return datos;
}

export async function rechazarBloqueo(barberiaId: string, bloqueoId: string): Promise<void> {
  await pedir<void>(`${base(barberiaId)}/${encodeURIComponent(bloqueoId)}/rechazar`, {
    metodo: 'POST',
    autenticado: true,
  });
}

// Un bloqueo cambia la lista, la agenda (bloqueos y huecos), el resumen y la disponibilidad.
export function invalidarBloqueos(cliente: QueryClient, barberiaId: string): Promise<unknown> {
  return Promise.all([
    cliente.invalidateQueries({ queryKey: claveBloqueos(barberiaId) }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'agenda'] }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'resumen'] }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'disponibilidad'] }),
  ]);
}

export function useCrearBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (entrada: CrearBloqueo) => crearBloqueo(barberiaId, entrada),
    onSuccess: () => invalidarBloqueos(cliente, barberiaId),
    onError: (error) => {
      if (error instanceof ErrorApi && error.codigo === 'BLOQUEO_REPETIDO') {
        void invalidarBloqueos(cliente, barberiaId);
      }
    },
  });
}

export function useQuitarBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (bloqueoId: string) => quitarBloqueo(barberiaId, bloqueoId),
    onSuccess: () => invalidarBloqueos(cliente, barberiaId),
  });
}

export function useEditarBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ bloqueoId, entrada }: { bloqueoId: string; entrada: EditarBloqueo }) =>
      editarBloqueo(barberiaId, bloqueoId, entrada),
    onSuccess: () => invalidarBloqueos(cliente, barberiaId),
    onError: (error) => {
      if (error instanceof ErrorApi && error.codigo === 'BLOQUEO_REPETIDO') {
        void invalidarBloqueos(cliente, barberiaId);
      }
    },
  });
}

export function useAprobarBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (bloqueoId: string) => aprobarBloqueo(barberiaId, bloqueoId),
    onSuccess: () => {
      // No devolver la promesa: permite que el onSuccess local de FilaPendiente inicie check y
      // pliegue antes de que el refetch retire el bloqueo de la caché.
      void invalidarBloqueos(cliente, barberiaId);
    },
  });
}

export function useRechazarBloqueo(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (bloqueoId: string) => rechazarBloqueo(barberiaId, bloqueoId),
    onSuccess: () => {
      void invalidarBloqueos(cliente, barberiaId);
    },
  });
}
