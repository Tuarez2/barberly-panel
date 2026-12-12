// Esquema, opciones en palabras, resumen en vivo y vista previa de Reglas y anticipo
// (ADM-10, ADM-15, D-61 a D-65, RN-PNL-A, RN-PAG-A; nodos 18:1450 y 19:1459).
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';

import {
  ALCANCES_ANTICIPO,
  calcularMontoAnticipo,
  esquemaEdicionReglas,
  MINUTOS_PAGO_ANTICIPO,
  MODOS_BLOQUEOS,
  TIPOS_ANTICIPO,
  type EntradaEdicionReglas,
  type ReglasBarberia,
  type ServicioGestion,
  type TipoAnticipo,
} from '@/api/contrato';
import { normalizarPrecio } from '@/pantallas/gestion-servicio-esquema';
import { textos } from '@/textos';
import { erroresPorCampo } from '@/textos/errores';

const t = textos.reglas;
const campos = esquemaEdicionReglas.shape;

// Plazos frecuentes en los selectores; cualquier otro valor guardado se agrega para no perderlo.
export const OPCIONES_CANCELACION = [0, 15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880] as const;
export const OPCIONES_ANTICIPACION_MIN = [0, 15, 30, 60, 120, 180, 240, 360, 720, 1440] as const;
export const OPCIONES_ANTICIPACION_MAX = [1, 3, 7, 14, 30, 60, 90] as const;

export const MAX_CITAS_MIN = 1;
export const MAX_CITAS_MAX = 10;
export const PORCENTAJE_MIN = 1;
export const PORCENTAJE_MAX = 100;

export interface OpcionPlazo {
  valor: number;
  etiqueta: string;
}

// Minutos (0 a 2880, multiplo de 15) en palabras naturales: "Sin mínimo", "30 minutos", "2 horas", "1 día"…
export function formatearPlazoMinutos(minutos: number): string {
  if (minutos === 0) return t.sinMinimo;
  if (minutos % 1440 === 0) {
    const dias = minutos / 1440;
    return dias === 1 ? '1 día' : `${dias} días`;
  }
  if (minutos < 60) return minutos === 1 ? '1 minuto' : `${minutos} minutos`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  const textoHoras = horas === 1 ? '1 hora' : `${horas} horas`;
  return resto === 0 ? textoHoras : `${textoHoras} y ${resto} min`;
}

export function formatearPlazoDias(dias: number): string {
  return dias === 1 ? '1 día' : `${dias} días`;
}

// "$10,00": separador decimal con coma para la vista previa al propietario.
export function formatearMoneda(monto: string): string {
  return `$${monto.replace('.', ',')}`;
}

// Inserta el valor guardado en orden numerico si no estaba en la lista predefinida.
export function opcionesConValorGuardado(
  base: readonly number[],
  guardado: number,
  formatear: (valor: number) => string,
): OpcionPlazo[] {
  const valores = base.includes(guardado) ? [...base] : [...base, guardado].sort((a, b) => a - b);
  return valores.map((valor) => ({ valor, etiqueta: formatear(valor) }));
}

// Resumen en vivo de las 4 reglas de reserva. Nunca usa "cancelar gratis".
export function construirResumenReglas(valores: {
  minutosMinAnticipacion: number;
  diasMaxAnticipacion: number;
  maxCitasActivas: number;
  minutosMinCancelacion: number;
}): string {
  const maxTexto = formatearPlazoDias(valores.diasMaxAnticipacion);
  const tramoReserva =
    valores.minutosMinAnticipacion === 0
      ? `reservar en cualquier momento hasta ${maxTexto} antes`
      : `reservar desde ${formatearPlazoMinutos(valores.minutosMinAnticipacion)} hasta ${maxTexto} antes`;
  const citasTexto =
    valores.maxCitasActivas === 1
      ? 'tener hasta 1 cita activa'
      : `tener hasta ${valores.maxCitasActivas} citas activas`;
  const cancelacionTexto =
    valores.minutosMinCancelacion === 0
      ? 'cancelar desde la app hasta la hora de la cita'
      : `cancelar desde la app hasta ${formatearPlazoMinutos(valores.minutosMinCancelacion)} antes`;
  return `Tus clientes pueden ${tramoReserva}, ${citasTexto} y ${cancelacionTexto}.`;
}

export interface EjemploAnticipo {
  servicioId: string;
  nombre: string;
  precio: string;
  anticipo: string;
  etiqueta: string;
  excluido: boolean;
}

export type ResultadoVistaPrevia =
  | { estado: 'sin-servicios' }
  | { estado: 'incompleto' }
  | { estado: 'listo'; ejemplos: EjemploAnticipo[] };

function aCentavosEnteros(precio: string): bigint {
  const [entero = '0', dec = '00'] = precio.split('.');
  return BigInt(entero) * 100n + BigInt(dec.padEnd(2, '0'));
}

// Vista previa con calcularMontoAnticipo sobre el servicio activo mas barato y el mas caro (D-61).
export function calcularVistaPreviaAnticipo(
  servicios: readonly ServicioGestion[],
  configuracion: {
    tipoAnticipo: TipoAnticipo;
    montoAnticipo: string;
    porcentajeAnticipo: number | undefined;
  },
  excluidos: readonly string[],
): ResultadoVistaPrevia {
  const activos = servicios
    .filter((servicio) => servicio.activo)
    .sort((a, b) => {
      const diferencia = aCentavosEnteros(a.precio) - aCentavosEnteros(b.precio);
      if (diferencia !== 0n) return diferencia < 0n ? -1 : 1;
      return a.nombre.localeCompare(b.nombre, 'es');
    });

  if (activos.length === 0) return { estado: 'sin-servicios' };

  const montoNormalizado = normalizarPrecio(configuracion.montoAnticipo.trim());
  const montoValido =
    configuracion.tipoAnticipo === 'FIJO'
      ? campos.montoAnticipo.unwrap().safeParse(montoNormalizado).success
      : true;
  const porcentajeValido =
    configuracion.tipoAnticipo === 'PORCENTAJE'
      ? typeof configuracion.porcentajeAnticipo === 'number' &&
        Number.isInteger(configuracion.porcentajeAnticipo) &&
        configuracion.porcentajeAnticipo >= PORCENTAJE_MIN &&
        configuracion.porcentajeAnticipo <= PORCENTAJE_MAX
      : true;

  if (!montoValido || !porcentajeValido) return { estado: 'incompleto' };

  const masBarato = activos[0]!;
  const masCaro = activos[activos.length - 1]!;
  const seleccionados =
    masBarato.id === masCaro.id
      ? [{ servicio: masBarato, etiqueta: t.etiquetaMasBarato }]
      : [
          { servicio: masBarato, etiqueta: t.etiquetaMasBarato },
          { servicio: masCaro, etiqueta: t.etiquetaMasCaro },
        ];

  const conjuntoExcluidos = new Set(excluidos);
  const ejemplos: EjemploAnticipo[] = seleccionados.map(({ servicio, etiqueta }) => {
    const anticipo = calcularMontoAnticipo(servicio.precio, {
      tipoAnticipo: configuracion.tipoAnticipo,
      montoAnticipo: configuracion.tipoAnticipo === 'FIJO' ? montoNormalizado : null,
      porcentajeAnticipo:
        configuracion.tipoAnticipo === 'PORCENTAJE' ? configuracion.porcentajeAnticipo : null,
    });
    return {
      servicioId: servicio.id,
      nombre: servicio.nombre,
      precio: servicio.precio,
      anticipo,
      etiqueta,
      excluido: conjuntoExcluidos.has(servicio.id),
    };
  });

  return { estado: 'listo', ejemplos };
}

const montoOpcional = z
  .string()
  .transform((texto) => texto.trim())
  .superRefine((texto, contexto) => {
    if (texto === '') return;
    const resultado = campos.montoAnticipo.unwrap().safeParse(normalizarPrecio(texto));
    if (!resultado.success) {
      contexto.addIssue({
        code: 'custom',
        message: resultado.error.issues[0]?.message ?? t.montoObligatorio,
      });
    }
  })
  .transform((texto) => (texto === '' ? '' : normalizarPrecio(texto)));

export const esquemaFormularioReglas = z
  .object({
    minutosMinCancelacion: campos.minutosMinCancelacion.unwrap(),
    minutosMinAnticipacion: campos.minutosMinAnticipacion.unwrap(),
    diasMaxAnticipacion: campos.diasMaxAnticipacion.unwrap(),
    maxCitasActivas: campos.maxCitasActivas.unwrap(),
    anticipoActivo: z.boolean(),
    tipoAnticipo: z.enum(TIPOS_ANTICIPO),
    montoAnticipo: montoOpcional,
    porcentajeAnticipo: campos.porcentajeAnticipo.unwrap().optional(),
    minutosPagoAnticipo: z
      .number()
      .refine(
        (minutos) => (MINUTOS_PAGO_ANTICIPO as readonly number[]).includes(minutos),
        'Elige 15, 30 o 60 minutos',
      ),
    alcanceAnticipo: z.enum(ALCANCES_ANTICIPO),
    serviciosSinAnticipo: z.array(z.uuid()),
    modoBloqueos: z.enum(MODOS_BLOQUEOS),
  })
  .superRefine((valores, contexto) => {
    if (valores.anticipoActivo && valores.tipoAnticipo === 'FIJO' && valores.montoAnticipo === '') {
      contexto.addIssue({
        code: 'custom',
        path: ['montoAnticipo'],
        message: t.montoObligatorio,
      });
    }
    if (
      valores.anticipoActivo &&
      valores.tipoAnticipo === 'PORCENTAJE' &&
      valores.porcentajeAnticipo === undefined
    ) {
      contexto.addIssue({
        code: 'custom',
        path: ['porcentajeAnticipo'],
        message: 'Ingresa un porcentaje entre 1 y 100',
      });
    }
  });

export type EntradaFormularioReglas = z.input<typeof esquemaFormularioReglas>;
export type SalidaFormularioReglas = z.output<typeof esquemaFormularioReglas>;
export type FormularioReglasRhf = UseFormReturn<
  EntradaFormularioReglas,
  unknown,
  SalidaFormularioReglas
>;

export function valoresFormularioReglas(reglas: ReglasBarberia): EntradaFormularioReglas {
  return {
    minutosMinCancelacion: reglas.minutosMinCancelacion,
    minutosMinAnticipacion: reglas.minutosMinAnticipacion,
    diasMaxAnticipacion: reglas.diasMaxAnticipacion,
    maxCitasActivas: reglas.maxCitasActivas,
    anticipoActivo: reglas.anticipoActivo,
    tipoAnticipo: reglas.tipoAnticipo,
    montoAnticipo: reglas.montoAnticipo ?? '',
    porcentajeAnticipo: reglas.porcentajeAnticipo ?? undefined,
    minutosPagoAnticipo: reglas.minutosPagoAnticipo,
    alcanceAnticipo: reglas.alcanceAnticipo,
    serviciosSinAnticipo: [...reglas.serviciosSinAnticipo],
    modoBloqueos: reglas.modoBloqueos,
  };
}

function mismosIds(a: readonly string[], b: readonly string[]): boolean {
  const conjunto = new Set(a);
  return conjunto.size === new Set(b).size && b.every((id) => conjunto.has(id));
}

// Solo envia los campos que cambiaron respecto a lo guardado; si el interruptor esta bloqueado no
// se incluye anticipoActivo para poder guardar el resto de la configuracion (RN-PNL-A).
export function cambiosReglasDe(
  original: ReglasBarberia,
  datos: SalidaFormularioReglas,
): EntradaEdicionReglas {
  const cambios: EntradaEdicionReglas = {};
  if (datos.minutosMinCancelacion !== original.minutosMinCancelacion) {
    cambios.minutosMinCancelacion = datos.minutosMinCancelacion;
  }
  if (datos.minutosMinAnticipacion !== original.minutosMinAnticipacion) {
    cambios.minutosMinAnticipacion = datos.minutosMinAnticipacion;
  }
  if (datos.diasMaxAnticipacion !== original.diasMaxAnticipacion) {
    cambios.diasMaxAnticipacion = datos.diasMaxAnticipacion;
  }
  if (datos.maxCitasActivas !== original.maxCitasActivas) {
    cambios.maxCitasActivas = datos.maxCitasActivas;
  }
  if (datos.anticipoActivo !== original.anticipoActivo) {
    cambios.anticipoActivo = datos.anticipoActivo;
  }
  if (datos.tipoAnticipo !== original.tipoAnticipo) {
    cambios.tipoAnticipo = datos.tipoAnticipo;
  }
  if (datos.montoAnticipo !== '' && datos.montoAnticipo !== (original.montoAnticipo ?? '')) {
    cambios.montoAnticipo = datos.montoAnticipo;
  }
  if (
    datos.porcentajeAnticipo !== undefined &&
    datos.porcentajeAnticipo !== (original.porcentajeAnticipo ?? undefined)
  ) {
    cambios.porcentajeAnticipo = datos.porcentajeAnticipo;
  }
  if (datos.minutosPagoAnticipo !== original.minutosPagoAnticipo) {
    cambios.minutosPagoAnticipo = datos.minutosPagoAnticipo;
  }
  if (datos.alcanceAnticipo !== original.alcanceAnticipo) {
    cambios.alcanceAnticipo = datos.alcanceAnticipo;
  }
  if (!mismosIds(datos.serviciosSinAnticipo, original.serviciosSinAnticipo)) {
    cambios.serviciosSinAnticipo = datos.serviciosSinAnticipo;
  }
  if (datos.modoBloqueos !== original.modoBloqueos) {
    cambios.modoBloqueos = datos.modoBloqueos;
  }
  return cambios;
}

const CAMPOS_CONOCIDOS = [
  'minutosMinCancelacion',
  'minutosMinAnticipacion',
  'diasMaxAnticipacion',
  'maxCitasActivas',
  'anticipoActivo',
  'tipoAnticipo',
  'montoAnticipo',
  'porcentajeAnticipo',
  'minutosPagoAnticipo',
  'alcanceAnticipo',
  'serviciosSinAnticipo',
  'modoBloqueos',
] as const;

export function marcarErroresReglasApi(formulario: FormularioReglasRhf, error: unknown): void {
  for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
    const conocido = CAMPOS_CONOCIDOS.find(
      (nombre) => campo === nombre || campo.startsWith(`${nombre}.`),
    );
    if (conocido) formulario.setError(conocido, { message: mensaje });
  }
}
