// Estadisticas del propietario (E5.C, EST-01 a EST-08, D-85): GET /barberias/:id/estadisticas,
// /estadisticas/demanda, /estadisticas/exportar y /estadisticas/resumen-semanal. Los filtros viajan en la consulta.
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { type ArchivoDescargado, pedir } from './cliente';
import type {
  DemandaEstadisticas,
  Estadisticas,
  PeriodoEstadisticas,
  ResumenSemanal,
} from './contrato';

export interface FiltrosEstadisticas {
  periodo: PeriodoEstadisticas;
  desde?: string;
  hasta?: string;
  barberoId?: string;
}

export function parametrosEstadisticas(filtros: FiltrosEstadisticas): string {
  const params = new URLSearchParams({ periodo: filtros.periodo });
  if (filtros.periodo === 'rango') {
    if (filtros.desde) params.set('desde', filtros.desde);
    if (filtros.hasta) params.set('hasta', filtros.hasta);
  }
  if (filtros.barberoId) params.set('barberoId', filtros.barberoId);
  return params.toString();
}

export const claveEstadisticas = (barberiaId: string, filtros: FiltrosEstadisticas) =>
  ['barberias', barberiaId, 'estadisticas', parametrosEstadisticas(filtros)] as const;

export const claveDemanda = (barberiaId: string, filtros: FiltrosEstadisticas) =>
  ['barberias', barberiaId, 'estadisticas', 'demanda', parametrosEstadisticas(filtros)] as const;

export async function obtenerEstadisticas(
  barberiaId: string,
  filtros: FiltrosEstadisticas,
  senal?: AbortSignal,
): Promise<Estadisticas> {
  const { datos } = await pedir<Estadisticas>(
    `/barberias/${encodeURIComponent(barberiaId)}/estadisticas?${parametrosEstadisticas(filtros)}`,
    { autenticado: true, senal },
  );
  return datos;
}

export async function obtenerDemanda(
  barberiaId: string,
  filtros: FiltrosEstadisticas,
  senal?: AbortSignal,
): Promise<DemandaEstadisticas> {
  const { datos } = await pedir<DemandaEstadisticas>(
    `/barberias/${encodeURIComponent(barberiaId)}/estadisticas/demanda?${parametrosEstadisticas(filtros)}`,
    { autenticado: true, senal },
  );
  return datos;
}

// Un rango sin las dos fechas no se pide: el panel espera a que el propietario las elija.
const filtrosCompletos = (filtros: FiltrosEstadisticas) =>
  filtros.periodo !== 'rango' || (Boolean(filtros.desde) && Boolean(filtros.hasta));

export function useEstadisticas(filtros: FiltrosEstadisticas, habilitado = true) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveEstadisticas(id, filtros),
    queryFn: ({ signal }) => obtenerEstadisticas(id, filtros, signal),
    enabled: habilitado && barberiaId !== null && filtrosCompletos(filtros),
    placeholderData: keepPreviousData,
  });
}

export function useDemanda(filtros: FiltrosEstadisticas, habilitado = true) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveDemanda(id, filtros),
    queryFn: ({ signal }) => obtenerDemanda(id, filtros, signal),
    enabled: habilitado && barberiaId !== null && filtrosCompletos(filtros),
    placeholderData: keepPreviousData,
  });
}

export const claveResumenSemanal = (barberiaId: string) =>
  ['barberias', barberiaId, 'estadisticas', 'resumen-semanal'] as const;

// IA-12 (D-85): el ultimo resumen LISTO o null. No depende de los filtros.
export async function obtenerResumenSemanal(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<ResumenSemanal | null> {
  const { datos } = await pedir<ResumenSemanal | null>(
    `/barberias/${encodeURIComponent(barberiaId)}/estadisticas/resumen-semanal`,
    { autenticado: true, senal },
  );
  return datos;
}

export function useResumenSemanal() {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveResumenSemanal(id),
    queryFn: ({ signal }) => obtenerResumenSemanal(id, signal),
    enabled: barberiaId !== null,
  });
}

// EST-08: GET /estadisticas/exportar devuelve el CSV (con BOM) como archivo para descargar.
export async function exportarEstadisticas(
  barberiaId: string,
  filtros: FiltrosEstadisticas,
): Promise<ArchivoDescargado> {
  const { datos } = await pedir<ArchivoDescargado>(
    `/barberias/${encodeURIComponent(barberiaId)}/estadisticas/exportar?${parametrosEstadisticas(filtros)}`,
    { autenticado: true, formato: 'archivo' },
  );
  return datos;
}

// Descarga en el navegador sin abrir otra pestana: enlace temporal con `download`. Con CORS el
// panel no ve Content-Disposition (no es cabecera expuesta), asi que el nombre por defecto lo arma
// quien llama con el periodo.
export function descargarArchivo(archivo: ArchivoDescargado, nombrePorDefecto: string): void {
  const url = URL.createObjectURL(archivo.contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = archivo.nombreArchivo ?? nombrePorDefecto;
  enlace.rel = 'noopener';
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  // Firefox cancela la descarga si el enlace se revoca en el mismo turno.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
