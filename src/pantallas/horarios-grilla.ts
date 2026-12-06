// Logica pura de la grilla semanal de Horarios (ADM-05, RN-05, RN-10, D-31, D-44): estado de la
// semana, acciones, validacion por dia, comparacion con la barberia y deteccion de cambios.
// La API valida de nuevo; aqui solo se anticipan los errores para mostrarlos junto al campo.
import type { DiaHorario } from '@/api/contrato';

import { DIAS } from './gestion-horario-esquema';

export interface PausaGrilla {
  inicio: string;
  fin: string;
}

export interface DiaGrilla {
  diaSemana: number;
  abierto: boolean;
  apertura: string;
  cierre: string;
  pausa: PausaGrilla | null;
}

// Siete dias en el orden de DIAS (lunes a domingo).
export type SemanaGrilla = DiaGrilla[];

export const APERTURA_POR_DEFECTO = '09:00';
export const CIERRE_POR_DEFECTO = '18:00';
export const PAUSA_POR_DEFECTO: PausaGrilla = { inicio: '13:00', fin: '14:00' };

const FORMATO_HORA = /^([01]\d|2[0-3]):(00|15|30|45)$/;

type FilaHorario = Pick<DiaHorario, 'diaSemana' | 'horaApertura' | 'horaCierre'> & {
  inicioPausa?: string | null;
  finPausa?: string | null;
};

function diaCerrado(diaSemana: number): DiaGrilla {
  return {
    diaSemana,
    abierto: false,
    apertura: APERTURA_POR_DEFECTO,
    cierre: CIERRE_POR_DEFECTO,
    pausa: null,
  };
}

// GET horarios (filas de un solo horario) a la semana: un dia sin fila queda cerrado (D-31).
export function semanaDesdeFilas(filas: readonly FilaHorario[]): SemanaGrilla {
  return DIAS.map(({ numero }) => {
    const fila = filas.find((otra) => otra.diaSemana === numero);
    if (!fila) return diaCerrado(numero);
    const { inicioPausa, finPausa } = fila;
    return {
      diaSemana: numero,
      abierto: true,
      apertura: fila.horaApertura,
      cierre: fila.horaCierre,
      pausa:
        inicioPausa != null && finPausa != null ? { inicio: inicioPausa, fin: finPausa } : null,
    };
  });
}

// Semana a las filas del PUT: solo los dias abiertos. Los cerrados se omiten.
export function filasDesdeSemana(semana: SemanaGrilla): DiaHorario[] {
  return semana
    .filter((dia) => dia.abierto)
    .map((dia) => ({
      diaSemana: dia.diaSemana,
      horaApertura: dia.apertura,
      horaCierre: dia.cierre,
      inicioPausa: dia.pausa ? dia.pausa.inicio : null,
      finPausa: dia.pausa ? dia.pausa.fin : null,
    }));
}

function reemplazar(
  semana: SemanaGrilla,
  diaSemana: number,
  cambio: (dia: DiaGrilla) => DiaGrilla,
): SemanaGrilla {
  return semana.map((dia) => (dia.diaSemana === diaSemana ? cambio(dia) : dia));
}

// Copia el estado completo (abierto, horas y pausa) del origen a los destinos.
export function copiarDia(
  semana: SemanaGrilla,
  origen: number,
  destinos: readonly number[],
): SemanaGrilla {
  const fuente = semana.find((dia) => dia.diaSemana === origen);
  if (!fuente) return semana;
  return semana.map((dia) =>
    dia.diaSemana !== origen && destinos.includes(dia.diaSemana)
      ? { ...fuente, diaSemana: dia.diaSemana, pausa: fuente.pausa ? { ...fuente.pausa } : null }
      : dia,
  );
}

const LUNES_A_VIERNES = [1, 2, 3, 4, 5];

export function aplicarLunesAViernes(semana: SemanaGrilla, origen: number): SemanaGrilla {
  return copiarDia(semana, origen, LUNES_A_VIERNES);
}

// Cerrar conserva las horas: al reabrir el dia recupera las ultimas.
export function abrirOCerrarDia(
  semana: SemanaGrilla,
  diaSemana: number,
  abierto: boolean,
): SemanaGrilla {
  return reemplazar(semana, diaSemana, (dia) => ({ ...dia, abierto }));
}

export function cambiarHora(
  semana: SemanaGrilla,
  diaSemana: number,
  campo: 'apertura' | 'cierre',
  hora: string,
): SemanaGrilla {
  return reemplazar(semana, diaSemana, (dia) => ({ ...dia, [campo]: hora }));
}

export function cambiarPausa(
  semana: SemanaGrilla,
  diaSemana: number,
  campo: keyof PausaGrilla,
  hora: string,
): SemanaGrilla {
  return reemplazar(semana, diaSemana, (dia) => ({
    ...dia,
    pausa: { ...(dia.pausa ?? PAUSA_POR_DEFECTO), [campo]: hora },
  }));
}

export function quitarPausa(semana: SemanaGrilla, diaSemana: number): SemanaGrilla {
  return reemplazar(semana, diaSemana, (dia) => ({ ...dia, pausa: null }));
}

export function ponerPausa(
  semana: SemanaGrilla,
  diaSemana: number,
  pausa: PausaGrilla = PAUSA_POR_DEFECTO,
): SemanaGrilla {
  return reemplazar(semana, diaSemana, (dia) => ({ ...dia, pausa: { ...pausa } }));
}

export type CampoGrilla = 'apertura' | 'cierre' | 'inicioPausa' | 'finPausa';
export type ErroresDia = Partial<Record<CampoGrilla, string>>;

export const mensajesGrilla = {
  formatoHora: 'Elige una hora en bloques de 15 minutos',
  cierreAntes: 'El cierre debe ser después de la apertura',
  pausaIncompleta: 'Completa el inicio y el fin de la pausa',
  pausaFinAntes: 'El fin de la pausa debe ser después de su inicio',
  pausaFuera: 'La pausa debe estar dentro del horario',
} as const;

const esHora = (valor: string): boolean => FORMATO_HORA.test(valor);

// Errores de un dia. Un dia cerrado no se valida (se omite del PUT).
export function validarDia(dia: DiaGrilla): ErroresDia {
  const errores: ErroresDia = {};
  if (!dia.abierto) return errores;

  const aperturaOk = esHora(dia.apertura);
  const cierreOk = esHora(dia.cierre);
  if (!aperturaOk) errores.apertura = mensajesGrilla.formatoHora;
  if (!cierreOk) errores.cierre = mensajesGrilla.formatoHora;
  if (aperturaOk && cierreOk && dia.cierre <= dia.apertura) {
    errores.cierre = mensajesGrilla.cierreAntes;
  }

  if (!dia.pausa) return errores;
  const { inicio, fin } = dia.pausa;
  if (inicio === '' || fin === '') {
    errores[inicio === '' ? 'inicioPausa' : 'finPausa'] = mensajesGrilla.pausaIncompleta;
    return errores;
  }
  const inicioOk = esHora(inicio);
  const finOk = esHora(fin);
  if (!inicioOk) errores.inicioPausa = mensajesGrilla.formatoHora;
  if (!finOk) errores.finPausa = mensajesGrilla.formatoHora;
  if (!inicioOk || !finOk) return errores;
  if (fin <= inicio) {
    errores.finPausa = mensajesGrilla.pausaFinAntes;
    return errores;
  }
  // Tocar la apertura o el cierre es valido: solo se rechaza salirse.
  if (aperturaOk && inicio < dia.apertura) errores.inicioPausa = mensajesGrilla.pausaFuera;
  else if (cierreOk && fin > dia.cierre) errores.finPausa = mensajesGrilla.pausaFuera;
  return errores;
}

export function validarSemana(semana: SemanaGrilla): Record<number, ErroresDia> {
  const resultado: Record<number, ErroresDia> = {};
  for (const dia of semana) resultado[dia.diaSemana] = validarDia(dia);
  return resultado;
}

export function hayErrores(semana: SemanaGrilla): boolean {
  return semana.some((dia) => Object.keys(validarDia(dia)).length > 0);
}

export type MotivoSalida = 'DIA_CERRADO' | 'ABRE_ANTES' | 'CIERRA_DESPUES';

export interface SalidaDia {
  diaSemana: number;
  motivos: MotivoSalida[];
  mensaje: string;
}

const MENSAJE_SALIDA: Record<MotivoSalida, string> = {
  DIA_CERRADO: 'La barbería cierra este día',
  ABRE_ANTES: 'Abre antes que la barbería',
  CIERRA_DESPUES: 'Cierra después que la barbería',
};

// Dias en que el horario de un barbero se sale del de la barberia (RN-05). Solo cuentan los dias
// abiertos del barbero; la pausa no se compara.
export function salidasDeBarberia(barbero: SemanaGrilla, barberia: SemanaGrilla): SalidaDia[] {
  const salidas: SalidaDia[] = [];
  for (const dia of barbero) {
    if (!dia.abierto) continue;
    const general = barberia.find((otro) => otro.diaSemana === dia.diaSemana);
    const motivos: MotivoSalida[] = [];
    if (!general?.abierto) {
      motivos.push('DIA_CERRADO');
    } else {
      if (dia.apertura < general.apertura) motivos.push('ABRE_ANTES');
      if (dia.cierre > general.cierre) motivos.push('CIERRA_DESPUES');
    }
    if (motivos.length > 0) {
      salidas.push({
        diaSemana: dia.diaSemana,
        motivos,
        mensaje: motivos.map((motivo) => MENSAJE_SALIDA[motivo]).join(' y '),
      });
    }
  }
  return salidas;
}

// Hay cambios si lo que se enviaria al PUT difiere; las horas de un dia cerrado no cuentan.
export function hayCambios(inicial: SemanaGrilla, actual: SemanaGrilla): boolean {
  return JSON.stringify(filasDesdeSemana(inicial)) !== JSON.stringify(filasDesdeSemana(actual));
}
