// Clientes que no vuelven (E4D.B, T10.8, ADM-11, PNL-02, D-69): GET /barberias/:id/clientes/inactivos.
import { useQuery } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { pedir } from './cliente';
import {
  type ClienteInactivo,
  type FichaCliente,
  LIMITE_CLIENTES_INACTIVOS_DEFECTO,
  type OrdenClientesInactivos,
  type RespuestaClientesInactivos,
} from './contrato';

export const claveClientesInactivos = (
  barberiaId: string,
  pagina: number,
  orden: OrdenClientesInactivos,
) => ['barberias', barberiaId, 'clientes-inactivos', { pagina, orden }] as const;

export const claveFichaCliente = (barberiaId: string, clave: string) =>
  ['barberias', barberiaId, 'clientes', clave] as const;

export async function obtenerFichaCliente(
  barberiaId: string,
  clave: string,
  senal?: AbortSignal,
): Promise<FichaCliente> {
  const respuesta = await pedir<FichaCliente>(
    `/barberias/${encodeURIComponent(barberiaId)}/clientes/${encodeURIComponent(clave)}`,
    { autenticado: true, senal },
  );
  return respuesta.datos;
}

export function useFichaCliente(clave: string | undefined) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  const claveLimpia = clave?.trim() ?? '';
  return useQuery({
    queryKey: claveFichaCliente(id, claveLimpia),
    queryFn: ({ signal }) => obtenerFichaCliente(id, claveLimpia, signal),
    enabled: barberiaId !== null && claveLimpia.length > 0,
    retry: false,
  });
}

export async function listarClientesInactivos(
  barberiaId: string,
  opciones: { pagina: number; limite?: number; orden: OrdenClientesInactivos },
  senal?: AbortSignal,
): Promise<RespuestaClientesInactivos> {
  const limite = opciones.limite ?? LIMITE_CLIENTES_INACTIVOS_DEFECTO;
  const params = new URLSearchParams({
    pagina: String(opciones.pagina),
    limite: String(limite),
    orden: opciones.orden,
  });
  const respuesta = await pedir<ClienteInactivo[]>(
    `/barberias/${encodeURIComponent(barberiaId)}/clientes/inactivos?${params.toString()}`,
    { autenticado: true, senal },
  );
  return {
    datos: respuesta.datos,
    meta: (respuesta.meta as RespuestaClientesInactivos['meta'] | undefined) ?? {
      pagina: opciones.pagina,
      limite,
      total: respuesta.datos.length,
    },
  };
}

export function useClientesInactivos(pagina: number, orden: OrdenClientesInactivos) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: claveClientesInactivos(id, pagina, orden),
    queryFn: ({ signal }) => listarClientesInactivos(id, { pagina, orden }, signal),
    enabled: barberiaId !== null,
  });
}

// Arma el enlace wa.me sin "+" ni espacios y con el mensaje codificado.
export function urlWhatsapp(telefono: string, mensaje: string): string {
  const digitos = telefono.replace(/\D+/g, '');
  const texto = mensaje.trim();
  return texto
    ? `https://wa.me/${digitos}?text=${encodeURIComponent(texto)}`
    : `https://wa.me/${digitos}`;
}
