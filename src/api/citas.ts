// Agenda y citas del panel (ADM-08, ADM-09, RES-16, D-66, D-67): agenda del dia, lista, detalle,
// cierre, cancelacion, reasignacion, busqueda de cliente por telefono y registro de citas.
// Las mutaciones invalidan la agenda, las citas y el resumen de la barberia.
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { pedir } from './cliente';
import type {
  Agenda,
  Cita,
  DetalleCita,
  EntradaCambiarEstadoCita,
  EntradaCambiarServicioCita,
  EntradaCancelarCita,
  EntradaReasignarCita,
  EntradaRegistrarCita,
  EstadoCita,
  RespuestaCitasBarberia,
  RespuestaClientes,
} from './contrato';

export interface FiltrosCitas {
  desde: string;
  hasta: string;
  barberoId?: string;
  estado?: readonly EstadoCita[];
  q?: string;
  pagina?: number;
  limite?: number;
}

export interface ConsultaAgendaPanel {
  fecha?: string;
  desde?: string;
  hasta?: string;
  barberoId?: string;
}

export const claveAgenda = (barberiaId: string, consulta: ConsultaAgendaPanel) =>
  ['barberias', barberiaId, 'agenda', consulta] as const;
export const claveCitas = (barberiaId: string, filtros: FiltrosCitas) =>
  ['barberias', barberiaId, 'citas', filtros] as const;
export const claveDetalleCita = (citaId: string) => ['citas', citaId] as const;

function aConsulta(valores: Record<string, string | undefined>): string {
  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(valores)) {
    if (valor !== undefined && valor !== '') parametros.set(clave, valor);
  }
  const texto = parametros.toString();
  return texto === '' ? '' : `?${texto}`;
}

const base = (barberiaId: string) => `/barberias/${encodeURIComponent(barberiaId)}`;

export async function obtenerAgenda(
  barberiaId: string,
  consulta: ConsultaAgendaPanel,
  senal?: AbortSignal,
): Promise<Agenda> {
  const { datos } = await pedir<Agenda>(`${base(barberiaId)}/agenda${aConsulta({ ...consulta })}`, {
    autenticado: true,
    senal,
  });
  return datos;
}

export async function listarCitas(
  barberiaId: string,
  filtros: FiltrosCitas,
  senal?: AbortSignal,
): Promise<RespuestaCitasBarberia> {
  const consulta = aConsulta({
    desde: filtros.desde,
    hasta: filtros.hasta,
    barberoId: filtros.barberoId,
    estado: filtros.estado?.join(','),
    q: filtros.q,
    pagina: filtros.pagina === undefined ? undefined : String(filtros.pagina),
    limite: filtros.limite === undefined ? undefined : String(filtros.limite),
  });
  const respuesta = await pedir<RespuestaCitasBarberia['datos']>(
    `${base(barberiaId)}/citas${consulta}`,
    { autenticado: true, senal },
  );
  const meta = (respuesta as unknown as RespuestaCitasBarberia).meta;
  return {
    datos: respuesta.datos,
    meta: meta ?? {
      pagina: filtros.pagina ?? 1,
      limite: respuesta.datos.length,
      total: respuesta.datos.length,
    },
  };
}

export async function obtenerCita(citaId: string, senal?: AbortSignal): Promise<DetalleCita> {
  const { datos } = await pedir<DetalleCita>(`/citas/${encodeURIComponent(citaId)}`, {
    autenticado: true,
    senal,
  });
  return datos;
}

// D-66, SEG-04: devuelve 0 o 1 cliente; nunca revela si el telefono tiene cuenta sin cita previa.
export async function buscarCliente(
  barberiaId: string,
  telefono: string,
  senal?: AbortSignal,
): Promise<RespuestaClientes['datos']> {
  const { datos } = await pedir<RespuestaClientes['datos']>(
    `${base(barberiaId)}/clientes${aConsulta({ telefono })}`,
    { autenticado: true, senal },
  );
  return datos;
}

async function enviarCita<T>(ruta: string, metodo: 'POST' | 'PATCH', cuerpo: unknown): Promise<T> {
  const { datos } = await pedir<T>(ruta, { metodo, cuerpo, autenticado: true });
  return datos;
}

export const registrarCita = (barberiaId: string, entrada: EntradaRegistrarCita) =>
  enviarCita<Cita>(`${base(barberiaId)}/citas`, 'POST', entrada);

export const cambiarEstadoCita = (citaId: string, entrada: EntradaCambiarEstadoCita) =>
  enviarCita<Cita>(`/citas/${encodeURIComponent(citaId)}/estado`, 'PATCH', entrada);

export const cancelarCita = (citaId: string, entrada: EntradaCancelarCita = {}) =>
  enviarCita<Cita>(`/citas/${encodeURIComponent(citaId)}/cancelar`, 'PATCH', entrada);

export const reasignarCita = (citaId: string, entrada: EntradaReasignarCita) =>
  enviarCita<Cita>(`/citas/${encodeURIComponent(citaId)}/reasignar`, 'PATCH', entrada);

export const cambiarServicioCita = (citaId: string, entrada: EntradaCambiarServicioCita) =>
  enviarCita<Cita>(`/citas/${encodeURIComponent(citaId)}/servicio`, 'PATCH', entrada);

export function useAgenda(barberiaId: string | null, consulta: ConsultaAgendaPanel) {
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveAgenda(id, consulta),
    queryFn: ({ signal }) => obtenerAgenda(id, consulta, signal),
    enabled: barberiaId !== null,
    refetchOnMount: 'always',
  });
}

export function useAgendaDelDia(barberiaId: string | null, fecha: string, barberoId?: string) {
  return useAgenda(barberiaId, { fecha, barberoId });
}

export function useCitas(barberiaId: string | null, filtros: FiltrosCitas) {
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveCitas(id, filtros),
    queryFn: ({ signal }) => listarCitas(id, filtros, signal),
    enabled: barberiaId !== null,
    refetchOnMount: 'always',
  });
}

export function useDetalleCita(citaId: string | null) {
  const id = citaId ?? '';
  return useQuery({
    queryKey: claveDetalleCita(id),
    queryFn: ({ signal }) => obtenerCita(id, signal),
    enabled: citaId !== null,
  });
}

// Se consulta solo con un telefono ya valido; sin reintentos para no multiplicar las solicitudes
// (limite de 30 por minuto, D-66).
export function useBuscarCliente(barberiaId: string | null, telefono: string | null) {
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: ['barberias', id, 'clientes', telefono] as const,
    queryFn: ({ signal }) => buscarCliente(id, telefono ?? '', signal),
    enabled: barberiaId !== null && telefono !== null,
    retry: false,
  });
}

// Cambios en equipo, horarios, servicios o plan alteran las columnas, nombres y huecos de la agenda.
export function invalidarAgendaYDisponibilidad(
  cliente: QueryClient,
  barberiaId: string,
): Promise<unknown> {
  return Promise.all([
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'agenda'] }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'disponibilidad'] }),
  ]);
}

export function invalidarAgenda(cliente: QueryClient, barberiaId: string): Promise<unknown> {
  return Promise.all([
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'agenda'] }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'citas'] }),
    cliente.invalidateQueries({ queryKey: ['barberias', barberiaId, 'resumen'] }),
    cliente.invalidateQueries({ queryKey: ['citas'] }),
  ]);
}

export function useRegistrarCita(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (entrada: EntradaRegistrarCita) => registrarCita(barberiaId, entrada),
    onSuccess: () => invalidarAgenda(cliente, barberiaId),
  });
}

export function useCambiarEstadoCita(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ citaId, entrada }: { citaId: string; entrada: EntradaCambiarEstadoCita }) =>
      cambiarEstadoCita(citaId, entrada),
    onSuccess: () => invalidarAgenda(cliente, barberiaId),
  });
}

export function useCancelarCita(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ citaId, entrada }: { citaId: string; entrada?: EntradaCancelarCita }) =>
      cancelarCita(citaId, entrada),
    onSuccess: () => invalidarAgenda(cliente, barberiaId),
  });
}

export function useReasignarCita(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ citaId, entrada }: { citaId: string; entrada: EntradaReasignarCita }) =>
      reasignarCita(citaId, entrada),
    onSuccess: () => invalidarAgenda(cliente, barberiaId),
  });
}

export function useCambiarServicioCita(barberiaId: string) {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ citaId, entrada }: { citaId: string; entrada: EntradaCambiarServicioCita }) =>
      cambiarServicioCita(citaId, entrada),
    onSuccess: () => invalidarAgenda(cliente, barberiaId),
  });
}
