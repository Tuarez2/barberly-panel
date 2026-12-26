// Horarios de la barberia en Gestion (ADM-05, RN-10, RN-24, D-31, D-44): rol P. GET trae el horario
// general (barberoId nulo) y el de cada barbero; PUT reemplaza todo el horario general y devuelve las
// citas que ya no caben, sin cancelarlas (RN-24).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { invalidarAgendaYDisponibilidad } from './citas';
import { pedir } from './cliente';
import type {
  DiaHorario,
  ElementoPersonal,
  HorarioAtencion,
  HorariosActualizados,
} from './contrato';

// Clave de TanStack Query de todos los horarios (general y de barberos) de una barberia.
export const claveHorarios = (barberiaId: string) => ['barberias', barberiaId, 'horarios'] as const;

// Sin filtro: el propietario recibe el general y el de cada barbero (D-44).
export async function listarHorarios(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<HorarioAtencion[]> {
  const { datos } = await pedir<HorarioAtencion[]>(`/barberias/${barberiaId}/horarios`, {
    autenticado: true,
    senal,
  });
  return datos;
}

// PUT /barberias/:id/horarios sin barberoId: un dia sin fila queda cerrado (D-31).
export async function guardarHorarioGeneral(
  barberiaId: string,
  horarios: DiaHorario[],
): Promise<HorariosActualizados> {
  const { datos } = await pedir<HorariosActualizados>(`/barberias/${barberiaId}/horarios`, {
    metodo: 'PUT',
    cuerpo: { horarios },
    autenticado: true,
  });
  return datos;
}

// PUT /barberias/:id/horarios con barberoId (ADM-06, D-44): reemplaza el horario propio del barbero.
export async function guardarHorarioBarbero(
  barberiaId: string,
  barberoId: string,
  horarios: DiaHorario[],
): Promise<HorariosActualizados> {
  const { datos } = await pedir<HorariosActualizados>(`/barberias/${barberiaId}/horarios`, {
    metodo: 'PUT',
    cuerpo: { barberoId, horarios },
    autenticado: true,
  });
  return datos;
}

export interface OpcionesGuardarHorarios {
  barberoId?: string;
  // PUT ?simular=true (T9.15): calcula las citasAfectadas sin guardar nada.
  simular?: boolean;
}

// PUT del horario general o, con barberoId, el de un barbero. Con simular no escribe en la API.
export async function guardarHorarios(
  barberiaId: string,
  horarios: DiaHorario[],
  { barberoId, simular = false }: OpcionesGuardarHorarios = {},
): Promise<HorariosActualizados> {
  const { datos } = await pedir<HorariosActualizados>(
    `/barberias/${encodeURIComponent(barberiaId)}/horarios${simular ? '?simular=true' : ''}`,
    {
      metodo: 'PUT',
      cuerpo: barberoId ? { barberoId, horarios } : { horarios },
      autenticado: true,
    },
  );
  return datos;
}

// Mutacion de guardarHorarios: solo el guardado real invalida horarios, agenda y disponibilidad.
export function useGuardarHorarios() {
  const { barberiaId } = useBarberiaActiva();
  const cliente = useQueryClient();
  const id = barberiaId ?? '';
  return useMutation({
    mutationFn: ({ horarios, ...opciones }: OpcionesGuardarHorarios & { horarios: DiaHorario[] }) =>
      guardarHorarios(id, horarios, opciones),
    onSuccess: async (_datos, { simular }) => {
      if (simular) return;
      await Promise.all([
        cliente.invalidateQueries({ queryKey: claveHorarios(id) }),
        invalidarAgendaYDisponibilidad(cliente, id),
      ]);
    },
  });
}

export function useHorarios() {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveHorarios(id),
    queryFn: ({ signal }) => listarHorarios(id, signal),
    enabled: barberiaId !== null,
  });
}

// Nombre de cada barbero para listar los que tienen horario propio (GET /barberias/:id/personal).
export const clavePersonalHorarios = (barberiaId: string) =>
  ['barberias', barberiaId, 'personal', 'horarios'] as const;

async function listarNombresBarberos(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<Map<string, string>> {
  // 50 es el limite maximo de la lista; una barberia con mas barberos muestra el nombre generico.
  const { datos } = await pedir<ElementoPersonal[]>(`/barberias/${barberiaId}/personal?limite=50`, {
    autenticado: true,
    senal,
  });
  const nombres = new Map<string, string>();
  for (const { barbero } of datos) {
    if (barbero) nombres.set(barbero.id, barbero.nombreVisible);
  }
  return nombres;
}

export function useNombresBarberos(activa: boolean) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: clavePersonalHorarios(id),
    queryFn: ({ signal }) => listarNombresBarberos(id, signal),
    enabled: activa && barberiaId !== null,
  });
}
