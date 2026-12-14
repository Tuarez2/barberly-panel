// Bandeja de notificaciones del panel del propietario (E4D.I, O3, AUT-09, D-84, RN-NOT-E):
// - Aislada por barberia activa (`/barberias/:id/notificaciones`).
// - Sondeo cada 60 s solo mientras la pestaña esta visible (`document.visibilityState === 'visible'`)
//   y refresco inmediato al volver a la pestaña, sin WebSockets ni dependencias nuevas.
import {
  type InfiniteData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect } from 'react';

import { pedir } from './cliente';
import {
  LIMITE_NOTIFICACIONES_DEFECTO,
  type NotificacionUsuario,
  type RespuestaNotificaciones,
} from './contrato';

export const INTERVALO_SONDEO_NOTIFICACIONES_MS = 60_000;

export const claveNotificacionesBarberia = (barberiaId: string) =>
  ['barberias', barberiaId, 'notificaciones'] as const;

const base = (barberiaId: string) => `/barberias/${encodeURIComponent(barberiaId)}/notificaciones`;

export async function listarNotificacionesBarberia(
  barberiaId: string,
  opciones: { limite?: number; antesDe?: string } = {},
  senal?: AbortSignal,
): Promise<RespuestaNotificaciones> {
  const consulta = new URLSearchParams();
  consulta.set('limite', String(opciones.limite ?? LIMITE_NOTIFICACIONES_DEFECTO));
  if (opciones.antesDe) consulta.set('antesDe', opciones.antesDe);
  const respuesta = await pedir<NotificacionUsuario[]>(
    `${base(barberiaId)}?${consulta.toString()}`,
    {
      autenticado: true,
      senal,
    },
  );
  return {
    datos: respuesta.datos,
    meta: (respuesta.meta as RespuestaNotificaciones['meta'] | undefined) ?? {
      limite: opciones.limite ?? LIMITE_NOTIFICACIONES_DEFECTO,
      siguienteCursor: null,
    },
  };
}

export async function marcarNotificacionBarberiaLeida(
  barberiaId: string,
  notificacionId: string,
): Promise<NotificacionUsuario> {
  const { datos } = await pedir<NotificacionUsuario>(
    `${base(barberiaId)}/${encodeURIComponent(notificacionId)}/leida`,
    { metodo: 'PATCH', autenticado: true },
  );
  return datos;
}

export async function marcarTodasNotificacionesBarberiaLeidas(barberiaId: string): Promise<void> {
  await pedir<void>(`${base(barberiaId)}/leidas`, { metodo: 'PATCH', autenticado: true });
}

// Consulta ligera (`limite=1`) para el contador de la campana + sondeo cada 60 s solo con pestaña
// visible y al volver a la pestaña (D-84). Al refrescar, invalida tanto el contador como la lista
// de la barberia activa.
export function useContadorNotificaciones(barberiaId: string | null) {
  const cliente = useQueryClient();
  const consulta = useQuery({
    queryKey: [...claveNotificacionesBarberia(barberiaId ?? ''), 'contador'] as const,
    queryFn: ({ signal }) => listarNotificacionesBarberia(barberiaId ?? '', { limite: 1 }, signal),
    enabled: barberiaId !== null,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (!barberiaId) return;
    const refrescarSiVisible = () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      void cliente.invalidateQueries({ queryKey: claveNotificacionesBarberia(barberiaId) });
    };
    const temporizador = window.setInterval(refrescarSiVisible, INTERVALO_SONDEO_NOTIFICACIONES_MS);
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        void cliente.invalidateQueries({ queryKey: claveNotificacionesBarberia(barberiaId) });
      }
    };
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.clearInterval(temporizador);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [barberiaId, cliente]);

  return {
    ...consulta,
    noLeidas: consulta.data?.meta.noLeidas ?? 0,
  };
}

export function useNotificacionesBarberia(barberiaId: string | null) {
  return useInfiniteQuery({
    queryKey: [...claveNotificacionesBarberia(barberiaId ?? ''), 'lista'] as const,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) =>
      listarNotificacionesBarberia(
        barberiaId ?? '',
        { limite: LIMITE_NOTIFICACIONES_DEFECTO, antesDe: pageParam },
        signal,
      ),
    getNextPageParam: (ultima) => ultima.meta.siguienteCursor ?? undefined,
    enabled: barberiaId !== null,
    refetchOnWindowFocus: false,
  });
}

export function useMarcarNotificacionLeida(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (notificacionId: string) =>
      marcarNotificacionBarberiaLeida(barberiaId, notificacionId),
    onSuccess: (actualizada) => {
      cliente.setQueryData<InfiniteData<RespuestaNotificaciones>>(
        [...claveNotificacionesBarberia(barberiaId), 'lista'],
        (anterior) => {
          if (!anterior) return anterior;
          let bajo = false;
          const paginas = anterior.pages.map((pagina) => ({
            ...pagina,
            datos: pagina.datos.map((item) => {
              if (item.id !== actualizada.id) return item;
              if (item.leidaEn === null && actualizada.leidaEn !== null) bajo = true;
              return actualizada;
            }),
          }));
          if (bajo && paginas[0]?.meta.noLeidas !== undefined) {
            paginas[0] = {
              ...paginas[0],
              meta: {
                ...paginas[0].meta,
                noLeidas: Math.max(0, paginas[0].meta.noLeidas - 1),
              },
            };
          }
          return { ...anterior, pages: paginas };
        },
      );
      void cliente.invalidateQueries({ queryKey: claveNotificacionesBarberia(barberiaId) });
    },
  });
}

export function useMarcarTodasNotificacionesLeidas(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: () => marcarTodasNotificacionesBarberiaLeidas(barberiaId),
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: claveNotificacionesBarberia(barberiaId) });
    },
  });
}
