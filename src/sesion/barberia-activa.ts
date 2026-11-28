// Barberia activa del panel (AUT-09, D-10): solo cuentan las membresias PROPIETARIO. Con una, se
// elige sola; con varias y ninguna guardada, se pide elegir; si la guardada ya no aparece en
// GET /usuarios/yo, se usa la primera por nombre. Las rutas con :id usan su barberiaId.
import type { MembresiaUsuario } from '@/api/contrato';

import { useSesion } from './proveedor-sesion';

export type ResultadoBarberiaActiva =
  { estado: 'ninguna' } | { estado: 'elegir' } | { estado: 'elegida'; membresia: MembresiaUsuario };

export function membresiasPropietario(membresias: MembresiaUsuario[]): MembresiaUsuario[] {
  return membresias
    .filter((membresia) => membresia.rol === 'PROPIETARIO')
    .sort((a, b) => a.barberia.nombre.localeCompare(b.barberia.nombre, 'es'));
}

export function resolverBarberiaActiva(
  propias: MembresiaUsuario[],
  guardadaId: string | null,
): ResultadoBarberiaActiva {
  const [primera] = propias;
  if (!primera) return { estado: 'ninguna' };
  const guardada = propias.find((membresia) => membresia.id === guardadaId);
  if (guardada) return { estado: 'elegida', membresia: guardada };
  if (propias.length === 1 || guardadaId) return { estado: 'elegida', membresia: primera };
  return { estado: 'elegir' };
}

export interface BarberiaActiva {
  propias: MembresiaUsuario[];
  resultado: ResultadoBarberiaActiva;
  membresia: MembresiaUsuario | null;
  // Para las rutas de la API con :id.
  barberiaId: string | null;
  elegir: (membresiaId: string) => void;
}

export function useBarberiaActiva(): BarberiaActiva {
  const { perfil, membresiaGuardadaId, guardarMembresia } = useSesion();
  const propias = membresiasPropietario(perfil?.membresias ?? []);
  const resultado = resolverBarberiaActiva(propias, membresiaGuardadaId);
  const membresia = resultado.estado === 'elegida' ? resultado.membresia : null;
  return {
    propias,
    resultado,
    membresia,
    barberiaId: membresia?.barberia.id ?? null,
    elegir: guardarMembresia,
  };
}
