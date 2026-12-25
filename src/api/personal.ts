// Personal e invitaciones en Gestion (ADM-03, ADM-04, ADM-12, RN-23, RN-25, D-06, D-08, D-45): rol P.
import { type QueryClient, useQuery } from '@tanstack/react-query';

import { useBarberiaActiva } from '@/sesion/barberia-activa';

import { claveBarberia } from './barberias';
import { pedir } from './cliente';
import { clavePersonalHorarios } from './horarios';
import { invalidarPanel } from './panel';
import type {
  ElementoPersonal,
  EntradaEdicionPersonal,
  EntradaInvitacionPersonal,
  FotoBarbero,
  InvitacionEnviada,
  RespuestaPersonal,
} from './contrato';

export const LIMITE_PERSONAL = 50;

export const clavePersonal = (barberiaId: string) => ['barberias', barberiaId, 'personal'] as const;

export const clavePersonalPagina = (barberiaId: string, pagina: number) =>
  ['barberias', barberiaId, 'personal', { pagina }] as const;

// GET /barberias/:id/personal?pagina=&limite=50: todas las membresias por nombre de usuario.
export async function listarPersonal(
  barberiaId: string,
  pagina = 1,
  senal?: AbortSignal,
): Promise<RespuestaPersonal> {
  const respuesta = await pedir<ElementoPersonal[]>(
    `/barberias/${barberiaId}/personal?pagina=${pagina}&limite=${LIMITE_PERSONAL}`,
    { autenticado: true, senal },
  );
  const meta = respuesta.meta ?? {
    pagina,
    limite: LIMITE_PERSONAL,
    total: respuesta.datos.length,
  };
  return {
    datos: respuesta.datos,
    meta: {
      pagina: meta.pagina ?? pagina,
      limite: meta.limite ?? LIMITE_PERSONAL,
      total: meta.total ?? respuesta.datos.length,
    },
  };
}

// POST /barberias/:id/personal/invitaciones { correo } → 201 identico exista o no la cuenta (RN-ADM-D).
export async function invitarPersonal(
  barberiaId: string,
  entrada: EntradaInvitacionPersonal,
): Promise<InvitacionEnviada> {
  const { datos } = await pedir<InvitacionEnviada>(
    `/barberias/${barberiaId}/personal/invitaciones`,
    { metodo: 'POST', cuerpo: entrada, autenticado: true },
  );
  return datos;
}

// PATCH /barberias/:id/personal/:membresiaId: estado, serviciosIds, puedeEditarHorario, nombreVisible.
export async function editarPersonal(
  barberiaId: string,
  membresiaId: string,
  cambios: EntradaEdicionPersonal,
): Promise<ElementoPersonal> {
  const { datos } = await pedir<ElementoPersonal>(
    `/barberias/${barberiaId}/personal/${membresiaId}`,
    { metodo: 'PATCH', cuerpo: cambios, autenticado: true },
  );
  return datos;
}

// PUT /barberias/:id/barberos/:barberoId/foto (multipart): reemplaza la foto del barbero.
export async function subirFotoBarbero(
  barberiaId: string,
  barberoId: string,
  imagen: File,
): Promise<FotoBarbero> {
  const formulario = new FormData();
  formulario.append('imagen', imagen);
  const { datos } = await pedir<FotoBarbero>(
    `/barberias/${barberiaId}/barberos/${barberoId}/foto`,
    { metodo: 'PUT', cuerpo: formulario, autenticado: true },
  );
  return datos;
}

// DELETE /barberias/:id/barberos/:barberoId/foto: 204, tambien si no habia foto.
export async function quitarFotoBarbero(barberiaId: string, barberoId: string): Promise<void> {
  await pedir<void>(`/barberias/${barberiaId}/barberos/${barberoId}/foto`, {
    metodo: 'DELETE',
    autenticado: true,
  });
}

export function usePersonal(pagina = 1) {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  return useQuery({
    queryKey: clavePersonalPagina(id, pagina),
    queryFn: ({ signal }) => listarPersonal(id, pagina, signal),
    enabled: barberiaId !== null,
  });
}

export async function invalidarTrasCambioPersonal(
  clienteConsultas: QueryClient,
  barberiaId: string,
): Promise<void> {
  await Promise.all([
    clienteConsultas.invalidateQueries({ queryKey: clavePersonal(barberiaId) }),
    clienteConsultas.invalidateQueries({ queryKey: clavePersonalHorarios(barberiaId) }),
    clienteConsultas.invalidateQueries({ queryKey: claveBarberia(barberiaId), exact: true }),
    clienteConsultas.invalidateQueries({ queryKey: ['barberias', barberiaId, 'barberos'] }),
    clienteConsultas.invalidateQueries({ queryKey: ['suscripcion', barberiaId] }),
    invalidarPanel(clienteConsultas, barberiaId),
  ]);
}
