// API de cierre, reapertura y transferencia de propiedad (E4D.BU, D-153, T10.350 y T10.351).
import { useQuery } from '@tanstack/react-query';

import { pedir } from './cliente';
import type {
  BarberiaCerrada,
  BarberiaReabierta,
  EntradaAceptarTransferencia,
  EntradaCerrarBarberia,
  EntradaCrearTransferenciaBarberia,
  EstadoCierreBarberia,
  TransferenciaAceptada,
  TransferenciaBarberia,
  TransferenciaRecibida,
} from './contrato';

export const claveEstadoCierre = (barberiaId: string) =>
  ['barberias', barberiaId, 'cierre'] as const;

export const claveMisTransferencias = ['transferencias', 'mias'] as const;

export async function obtenerEstadoCierre(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<EstadoCierreBarberia> {
  const { datos } = await pedir<EstadoCierreBarberia>(
    `/barberias/${encodeURIComponent(barberiaId)}/cierre`,
    { autenticado: true, senal },
  );
  return datos;
}

export async function cerrarBarberia(
  barberiaId: string,
  entrada: EntradaCerrarBarberia,
): Promise<BarberiaCerrada> {
  const { datos } = await pedir<BarberiaCerrada>(
    `/barberias/${encodeURIComponent(barberiaId)}/cerrar`,
    { metodo: 'POST', cuerpo: entrada, autenticado: true },
  );
  return datos;
}

export async function reabrirBarberia(barberiaId: string): Promise<BarberiaReabierta> {
  const { datos } = await pedir<BarberiaReabierta>(
    `/barberias/${encodeURIComponent(barberiaId)}/reabrir`,
    { metodo: 'POST', autenticado: true },
  );
  return datos;
}

export async function crearTransferenciaBarberia(
  barberiaId: string,
  entrada: EntradaCrearTransferenciaBarberia,
): Promise<TransferenciaBarberia> {
  const { datos } = await pedir<TransferenciaBarberia>(
    `/barberias/${encodeURIComponent(barberiaId)}/transferencia`,
    { metodo: 'POST', cuerpo: entrada, autenticado: true },
  );
  return datos;
}

export async function cancelarTransferenciaBarberia(barberiaId: string): Promise<void> {
  await pedir<void>(`/barberias/${encodeURIComponent(barberiaId)}/transferencia`, {
    metodo: 'DELETE',
    autenticado: true,
  });
}

export async function listarMisTransferencias(
  senal?: AbortSignal,
): Promise<TransferenciaRecibida[]> {
  const { datos } = await pedir<TransferenciaRecibida[]>('/transferencias/mias', {
    autenticado: true,
    senal,
  });
  return datos;
}

export async function aceptarTransferencia(
  transferenciaId: string,
  entrada: EntradaAceptarTransferencia,
): Promise<TransferenciaAceptada> {
  const { datos } = await pedir<TransferenciaAceptada>(
    `/transferencias/${encodeURIComponent(transferenciaId)}/aceptar`,
    { metodo: 'POST', cuerpo: entrada, autenticado: true },
  );
  return datos;
}

export async function rechazarTransferencia(transferenciaId: string): Promise<void> {
  await pedir<void>(`/transferencias/${encodeURIComponent(transferenciaId)}/rechazar`, {
    metodo: 'POST',
    autenticado: true,
  });
}

export function useEstadoCierre(barberiaId: string | null) {
  return useQuery({
    queryKey: claveEstadoCierre(barberiaId ?? ''),
    queryFn: ({ signal }) => obtenerEstadoCierre(barberiaId ?? '', signal),
    enabled: barberiaId !== null,
    retry: false,
  });
}

// D-153 (ajuste 4): si esta consulta falla, nunca bloquea el acceso normal al panel.
export function useMisTransferencias(habilitado: boolean) {
  return useQuery({
    queryKey: claveMisTransferencias,
    queryFn: ({ signal }) => listarMisTransferencias(signal),
    enabled: habilitado,
    retry: false,
    staleTime: 30_000,
  });
}
