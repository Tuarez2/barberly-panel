// Datos y validación del formulario Registrar cita (RES-16, D-66, D-67). El backend vuelve a validar.
import { z } from 'zod';

import { type EntradaRegistrarCita, esquemaNombre, MAXIMO_NOTAS_CITA } from '@/api/contrato';
import { textos } from '@/textos';
import { aIniciaEnUtc } from '@/utilidades/zona-horaria';

const t = textos.registrarCita;

// Acepta 991234567, 0991234567 o +593991234567; devuelve +593 y 9 dígitos, o null.
export function normalizarTelefonoEcuador(texto: string): string | null {
  let digitos = texto.replace(/\D/g, '');
  if (digitos.startsWith('593')) digitos = digitos.slice(3);
  else if (digitos.startsWith('0')) digitos = digitos.slice(1);
  return /^\d{9}$/.test(digitos) ? `+593${digitos}` : null;
}

export const esquemaFormularioCita = z
  .object({
    servicioId: z.string().min(1, t.elegirServicio),
    barberoId: z.string().min(1, t.elegirBarbero),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, t.fechaInvalida),
    hora: z.string().regex(/^\d{2}:\d{2}$/, t.elegirHorario),
    telefono: z.string().refine((v) => normalizarTelefonoEcuador(v) !== null, t.telefonoInvalido),
    clienteId: z.string(),
    nombre: z.string(),
    notas: z.string().max(MAXIMO_NOTAS_CITA, t.notasLargas(MAXIMO_NOTAS_CITA)),
  })
  .superRefine((valores, contexto) => {
    if (valores.clienteId !== '') return;
    if (valores.nombre.trim() === '') {
      contexto.addIssue({ code: 'custom', path: ['nombre'], message: t.nombreObligatorio });
      return;
    }
    const nombre = esquemaNombre.safeParse(valores.nombre);
    if (!nombre.success) {
      contexto.addIssue({
        code: 'custom',
        path: ['nombre'],
        message: nombre.error.issues[0]?.message ?? t.nombreObligatorio,
      });
    }
  });

export type ValoresCita = z.infer<typeof esquemaFormularioCita>;

// Cuerpo sin claveIdempotencia (se añade al enviar).
export type CuerpoCita = Omit<EntradaRegistrarCita, 'claveIdempotencia'>;

export function aCuerpoCita(valores: ValoresCita, zona: string): CuerpoCita {
  const telefono = normalizarTelefonoEcuador(valores.telefono) ?? valores.telefono;
  const notas = valores.notas.trim();
  const nombreNormalizado = esquemaNombre.safeParse(valores.nombre);
  return {
    servicioId: valores.servicioId,
    barberoId: valores.barberoId,
    iniciaEn: aIniciaEnUtc(valores.fecha, valores.hora, zona),
    ...(valores.clienteId !== ''
      ? { clienteId: valores.clienteId }
      : {
          nombreCliente: nombreNormalizado.success ? nombreNormalizado.data : valores.nombre.trim(),
          telefonoCliente: telefono,
        }),
    ...(notas !== '' ? { notas } : {}),
  };
}
