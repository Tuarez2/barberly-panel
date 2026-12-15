// Utilidades de /estadisticas (E5.C, D-85): filtros en la URL, validacion de ayuda del rango y
// formato de periodos y variaciones. Sin componentes (fast refresh).
import { DateTime } from 'luxon';
import { useSearchParams } from 'react-router';

import type { Estadisticas, PeriodoEstadisticas } from '@/api/contrato';
import { MAXIMO_DIAS_ESTADISTICAS, PERIODOS_ESTADISTICAS } from '@/api/contrato';
import type { FiltrosEstadisticas } from '@/api/estadisticas';
import { textos } from '@/textos';

const t = textos.estadisticas;

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;
export const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'] as const;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------------------------------------
// Filtros en la URL (?periodo=&desde=&hasta=&barbero=), para volver atras y compartir el enlace.

export function useFiltrosEstadisticas() {
  const [params, setParams] = useSearchParams();
  const periodoUrl = params.get('periodo');
  const periodo: PeriodoEstadisticas = (PERIODOS_ESTADISTICAS as readonly string[]).includes(
    periodoUrl ?? '',
  )
    ? (periodoUrl as PeriodoEstadisticas)
    : 'mes';
  const desde = params.get('desde') ?? '';
  const hasta = params.get('hasta') ?? '';
  const barberoId = params.get('barbero') ?? '';
  const filtros: FiltrosEstadisticas = {
    periodo,
    ...(periodo === 'rango' && FECHA.test(desde) ? { desde } : {}),
    ...(periodo === 'rango' && FECHA.test(hasta) ? { hasta } : {}),
    ...(barberoId ? { barberoId } : {}),
  };
  const cambiar = (cambios: Record<string, string | null>) => {
    setParams(
      (actuales) => {
        const siguientes = new URLSearchParams(actuales);
        for (const [clave, valor] of Object.entries(cambios)) {
          if (valor === null || valor === '') siguientes.delete(clave);
          else siguientes.set(clave, valor);
        }
        return siguientes;
      },
      { replace: true },
    );
  };
  return { filtros, desde, hasta, cambiar };
}

// Validacion solo de ayuda: la API vuelve a validar (422).
export function errorRango(desde: string, hasta: string): string | null {
  if (!desde || !hasta) return t.elegirRango;
  if (hasta < desde) return t.rangoInvalido;
  const dias = DateTime.fromISO(hasta).diff(DateTime.fromISO(desde), 'days').days + 1;
  if (dias > MAXIMO_DIAS_ESTADISTICAS) return t.rangoLargo;
  return null;
}

// ---------------------------------------------------------------------------------------------
// Formato.

const fechaLarga = (fecha: DateTime) => `${fecha.day} de ${MESES[fecha.month - 1]}`;

export function etiquetaRango(desde: string, hasta: string): string {
  const a = DateTime.fromISO(desde);
  const b = DateTime.fromISO(hasta);
  if (desde === hasta) return fechaLarga(a);
  if (a.year !== b.year) return `${fechaLarga(a)} de ${a.year} al ${fechaLarga(b)} de ${b.year}`;
  if (a.month === b.month) return `${a.day} al ${fechaLarga(b)}`;
  return `${fechaLarga(a)} al ${fechaLarga(b)}`;
}

export function textoComparacion(periodo: Estadisticas['periodo']): string {
  switch (periodo.periodo) {
    case 'hoy':
      return t.vsAyer;
    case 'semana':
      return t.vsSemana;
    case 'mes':
      return t.vsMes(MESES[DateTime.fromISO(periodo.anteriorDesde).month - 1] ?? '');
    default:
      return t.vsPeriodo;
  }
}

type FormaDelta = 'porcentaje' | 'puntos' | 'dinero';

// Forma comun de las cuatro tarjetas (dinero como texto, conteos y porcentajes como numero).
interface IndicadorEstadisticas {
  actual: string | number;
  anterior: string | number;
  variacion: number | null;
}

// Ingresos y citas: variacion relativa de la API. Ocupacion: diferencia en puntos. Ticket: en $.
export function textoDelta(
  indicador: IndicadorEstadisticas,
  forma: FormaDelta,
): { texto: string; tono: 'sube' | 'baja' | 'igual' | 'sin' } {
  if (indicador.variacion === null) return { texto: t.sinComparacion, tono: 'sin' };
  const actual = Number(indicador.actual);
  const anterior = Number(indicador.anterior);
  const diferencia =
    forma === 'porcentaje'
      ? indicador.variacion
      : Math.round((actual - anterior) * (forma === 'dinero' ? 100 : 10)) /
        (forma === 'dinero' ? 100 : 10);
  if (diferencia === 0) return { texto: t.igual, tono: 'igual' };
  const texto =
    forma === 'porcentaje'
      ? t.porcentaje(diferencia)
      : forma === 'puntos'
        ? t.puntos(diferencia)
        : t.dinero(diferencia);
  return { texto, tono: diferencia > 0 ? 'sube' : 'baja' };
}
