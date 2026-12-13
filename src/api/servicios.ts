// Servicios de la barberia en Gestion (ADM-02, ADM-14, RN-21, RN-22, D-49): rol P. Nunca se
// eliminan; se desactivan con PATCH `activo` (RN-21).
import { useQuery } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { pedir } from './cliente';
import type {
  CodigoEstiloCorte,
  EntradaSugerirDescripcionServicio,
  ServicioGestion,
  SugerenciaDescripcion,
} from './contrato';

// Clave de TanStack Query del listado con inactivos de una barberia.
export const claveServiciosGestion = (barberiaId: string) =>
  ['barberias', barberiaId, 'servicios', 'gestion'] as const;

// Hueco 3: GET /barberias/:id/servicios?incluirInactivos=true trae activos e inactivos.
export async function listarServiciosGestion(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<ServicioGestion[]> {
  const { datos } = await pedir<ServicioGestion[]>(
    `/barberias/${barberiaId}/servicios?incluirInactivos=true`,
    { autenticado: true, senal },
  );
  return datos;
}

// Lo que el panel envia: la descripcion vacia ('') la borra al editar.
export interface NuevoServicio {
  nombre: string;
  descripcion?: string;
  etiquetasEstilo: CodigoEstiloCorte[];
  precio: string;
  duracionMinutos: number;
}

export type CambiosServicio = Partial<NuevoServicio> & {
  activo?: boolean;
  sinAnticipo?: boolean;
};

// POST /barberias/:id/servicios → 201 con el <servicio>.
export async function crearServicio(
  barberiaId: string,
  servicio: NuevoServicio,
): Promise<ServicioGestion> {
  const { datos } = await pedir<ServicioGestion>(`/barberias/${barberiaId}/servicios`, {
    metodo: 'POST',
    cuerpo: servicio,
    autenticado: true,
  });
  return datos;
}

// PATCH /barberias/:id/servicios/:servicioId con al menos un dato; etiquetasEstilo reemplaza el
// conjunto.
export async function editarServicio(
  barberiaId: string,
  servicioId: string,
  cambios: CambiosServicio,
): Promise<ServicioGestion> {
  const { datos } = await pedir<ServicioGestion>(
    `/barberias/${barberiaId}/servicios/${servicioId}`,
    { metodo: 'PATCH', cuerpo: cambios, autenticado: true },
  );
  return datos;
}

export const TIEMPO_MAXIMO_SUGERENCIA_IA_MS = 8_000;

// D-77, I1, S2: POST /barberias/:id/servicios/sugerir-descripcion (solo P; nunca guarda).
export async function sugerirDescripcionServicio(
  barberiaId: string,
  entrada: EntradaSugerirDescripcionServicio,
  senal?: AbortSignal,
): Promise<SugerenciaDescripcion> {
  const { datos } = await pedir<SugerenciaDescripcion>(
    `/barberias/${barberiaId}/servicios/sugerir-descripcion`,
    {
      metodo: 'POST',
      cuerpo: entrada,
      autenticado: true,
      senal,
    },
  );
  return datos;
}

export function useServiciosGestion() {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveServiciosGestion(id),
    queryFn: ({ signal }) => listarServiciosGestion(id, signal),
    enabled: barberiaId !== null,
  });
}
