// Esquema y valores del formulario de servicio (ADM-02, ADM-14, RN-22, D-49): las reglas de POST
// /barberias/:id/servicios del contrato, con el precio como texto del formulario.
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import { esquemaEntradaServicio, type ServicioGestion } from '@/api/contrato';
import { textos } from '@/textos';
import { erroresPorCampo } from '@/textos/errores';

const t = textos.formularioServicio;
const campos = esquemaEntradaServicio.shape;

// RN-22: multiplo de 15 de 15 a 240 (CampoNumero con paso 15).
export const DURACION_MIN = 15;
export const DURACION_MAX = 240;
export const DURACION_PASO = 15;

// "25", "25.5" o "25,50" se envian como "25.00", "25.50" y "25.50"; lo demas lo rechaza el contrato.
export function normalizarPrecio(texto: string): string {
  const conPunto = texto.replace(',', '.');
  if (/^\d+$/.test(conPunto)) return `${conPunto}.00`;
  if (/^\d+\.\d$/.test(conPunto)) return `${conPunto}0`;
  return conPunto;
}

export const esquemaFormularioServicio = z.object({
  nombre: campos.nombre,
  descripcion: campos.descripcion.unwrap(),
  precio: z
    .string()
    .trim()
    .min(1, t.precioObligatorio)
    .transform(normalizarPrecio)
    .pipe(campos.precio),
  duracionMinutos: campos.duracionMinutos,
  etiquetasEstilo: campos.etiquetasEstilo.unwrap(),
  sinAnticipo: z.boolean(),
});

export type EntradaFormularioServicio = z.input<typeof esquemaFormularioServicio>;
export type SalidaFormularioServicio = z.output<typeof esquemaFormularioServicio>;
export type FormularioServicioRhf = UseFormReturn<
  EntradaFormularioServicio,
  unknown,
  SalidaFormularioServicio
>;

const CAMPOS = [
  'nombre',
  'descripcion',
  'precio',
  'duracionMinutos',
  'etiquetasEstilo',
  'sinAnticipo',
] as const;

export function valoresFormulario(servicio?: ServicioGestion): EntradaFormularioServicio {
  return {
    nombre: servicio?.nombre ?? '',
    descripcion: servicio?.descripcion ?? '',
    precio: servicio?.precio ?? '',
    duracionMinutos: servicio?.duracionMinutos ?? 30,
    etiquetasEstilo: servicio?.etiquetasEstilo ?? [],
    sinAnticipo: servicio?.sinAnticipo ?? false,
  };
}

// DATOS_INVALIDOS de la API junto al campo (p. ej. nombre repetido o "etiquetasEstilo.0").
export function marcarErroresApi(formulario: FormularioServicioRhf, error: unknown): void {
  for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
    const conocido = CAMPOS.find((nombre) => campo === nombre || campo.startsWith(`${nombre}.`));
    if (conocido) formulario.setError(conocido, { message: mensaje });
  }
}
