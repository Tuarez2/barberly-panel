// Dias, horas y formulario del horario general (ADM-05, RN-10, D-31): las reglas de un dia de PUT
// /barberias/:id/horarios del contrato. La API valida de nuevo.
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import {
  type CitaAfectada,
  type DiaHorario,
  esquemaDiaHorario,
  type HorarioAtencion,
} from '@/api/contrato';
import { textos } from '@/textos';
import { erroresPorCampo } from '@/textos/errores';

// diaSemana 0 es domingo; la semana se muestra de lunes a domingo. El slug va en la ruta.
export const DIAS = [
  { numero: 1, slug: 'lunes', nombre: 'Lunes' },
  { numero: 2, slug: 'martes', nombre: 'Martes' },
  { numero: 3, slug: 'miercoles', nombre: 'Miércoles' },
  { numero: 4, slug: 'jueves', nombre: 'Jueves' },
  { numero: 5, slug: 'viernes', nombre: 'Viernes' },
  { numero: 6, slug: 'sabado', nombre: 'Sábado' },
  { numero: 0, slug: 'domingo', nombre: 'Domingo' },
] as const;

export type Dia = (typeof DIAS)[number];

// RN-10: horas en bloques de 15 minutos, de 00:00 a 23:45.
export const HORAS = Array.from({ length: 96 }, (_, indice) => {
  const horas = String(Math.floor(indice / 4)).padStart(2, '0');
  const minutos = String((indice % 4) * 15).padStart(2, '0');
  return `${horas}:${minutos}`;
});

// Filas del horario general (barberoId nulo), sin barberoId: asi las acepta el PUT.
export function horarioGeneral(horarios: readonly HorarioAtencion[]): DiaHorario[] {
  return horarios
    .filter((fila) => fila.barberoId === null)
    .map(({ diaSemana, horaApertura, horaCierre, inicioPausa, finPausa }) => ({
      diaSemana,
      horaApertura,
      horaCierre,
      inicioPausa,
      finPausa,
    }));
}

// Filas del horario propio de un barbero (D-44), sin barberoId: asi las acepta el PUT con barberoId.
export function horarioDeBarbero(
  horarios: readonly HorarioAtencion[],
  barberoId: string,
): DiaHorario[] {
  return horarios
    .filter((fila) => fila.barberoId === barberoId)
    .map(({ diaSemana, horaApertura, horaCierre, inicioPausa, finPausa }) => ({
      diaSemana,
      horaApertura,
      horaCierre,
      inicioPausa,
      finPausa,
    }));
}

const esquemaValores = z.object({
  abierto: z.boolean(),
  horaApertura: z.string(),
  horaCierre: z.string(),
  conPausa: z.boolean(),
  inicioPausa: z.string(),
  finPausa: z.string(),
});

export type ValoresDia = z.infer<typeof esquemaValores>;

export function diaDe(valores: ValoresDia, diaSemana: number): DiaHorario {
  return {
    diaSemana,
    horaApertura: valores.horaApertura,
    horaCierre: valores.horaCierre,
    inicioPausa: valores.conPausa ? valores.inicioPausa : null,
    finPausa: valores.conPausa ? valores.finPausa : null,
  };
}

// Un dia cerrado no se valida: se omite del PUT (D-31).
export const esquemaFormularioDia = esquemaValores.superRefine((valores, contexto) => {
  if (!valores.abierto) return;
  const resultado = esquemaDiaHorario.safeParse(diaDe(valores, 0));
  if (resultado.success) return;
  for (const problema of resultado.error.issues) {
    contexto.addIssue({ code: 'custom', path: problema.path, message: problema.message });
  }
});

export type FormularioDiaRhf = UseFormReturn<ValoresDia>;

export function valoresDia(fila?: DiaHorario): ValoresDia {
  return {
    abierto: fila !== undefined,
    horaApertura: fila?.horaApertura ?? '09:00',
    horaCierre: fila?.horaCierre ?? '18:00',
    conPausa: (fila?.inicioPausa ?? null) !== null,
    inicioPausa: fila?.inicioPausa ?? '13:00',
    finPausa: fila?.finPausa ?? '14:00',
  };
}

const CAMPOS = ['horaApertura', 'horaCierre', 'inicioPausa', 'finPausa'] as const;

// "09:00 – 18:00 · Pausa 13:00 – 14:00" o "Cerrado".
export function resumenDia(
  fila: Pick<DiaHorario, 'horaApertura' | 'horaCierre' | 'inicioPausa' | 'finPausa'> | undefined,
): string {
  if (!fila) return textos.horarios.cerrado;
  const rango = textos.horarios.rango(fila.horaApertura, fila.horaCierre);
  if (!fila.inicioPausa || !fila.finPausa) return rango;
  return `${rango} · ${textos.horarios.pausa(fila.inicioPausa, fila.finPausa)}`;
}

// Editar dia vuelve a Horarios o al detalle del barbero con el dia guardado y las citas afectadas.
export interface EstadoGuardadoHorario {
  guardado: string;
  citasAfectadas: CitaAfectada[];
}

export function estadoGuardadoHorario(estado: unknown): EstadoGuardadoHorario | null {
  const posible = estado as Partial<EstadoGuardadoHorario> | null;
  if (typeof posible?.guardado !== 'string' || !Array.isArray(posible.citasAfectadas)) return null;
  return { guardado: posible.guardado, citasAfectadas: posible.citasAfectadas };
}

// DATOS_INVALIDOS de la API ("horarios.<indice>.<campo>") junto al campo, solo si es de este dia.
export function marcarErroresDia(
  formulario: FormularioDiaRhf,
  error: unknown,
  indiceDia: number,
): void {
  for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
    const [raiz, indice, nombre] = campo.split('.');
    const conocido = CAMPOS.find((otro) => otro === nombre);
    if (raiz === 'horarios' && Number(indice) === indiceDia && conocido) {
      formulario.setError(conocido, { message: mensaje });
    }
  }
}
