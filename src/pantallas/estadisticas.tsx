// Ruta /estadisticas (E5.C, T6.4: EST-01 a EST-03, HU-EST-01, RN-38, D-85). Filtros de periodo y
// barbero en la URL, tarjetas comparadas con el periodo anterior e ingresos por barbero, dia y
// metodo. Todo lo calcula la API en la zona de la barberia; el panel solo presenta.
import { DateTime } from 'luxon';
import { useSearchParams } from 'react-router';

import type { Estadisticas, PeriodoEstadisticas } from '@/api/contrato';
import { MAXIMO_DIAS_ESTADISTICAS, PERIODOS_ESTADISTICAS } from '@/api/contrato';
import { type FiltrosEstadisticas, useEstadisticas } from '@/api/estadisticas';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { Chip } from '@/componentes/chip';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { SelectorFecha } from '@/componentes/selector-fecha';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import {
  BarrasHorizontales,
  GraficoColumnas,
  type PuntoColumna,
  TarjetaSeccion,
} from './estadisticas-graficos';

const t = textos.estadisticas;
const ZONA_POR_DEFECTO = 'America/Guayaquil';
const MESES = [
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
const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'] as const;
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

function textoComparacion(periodo: Estadisticas['periodo']): string {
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

// ---------------------------------------------------------------------------------------------
// Piezas.

function Filtros({
  filtros,
  desde,
  hasta,
  cambiar,
  zonaHoraria,
}: ReturnType<typeof useFiltrosEstadisticas> & { zonaHoraria: string }) {
  const personal = usePersonal();
  const barberos = (personal.data?.datos ?? []).flatMap((miembro) =>
    miembro.barbero && miembro.estado === 'ACTIVO' ? [miembro.barbero] : [],
  );
  const error = filtros.periodo === 'rango' ? errorRango(desde, hasta) : null;
  return (
    <div className="grid gap-3">
      <div role="group" aria-label={t.filtroPeriodo} className="flex flex-wrap gap-2">
        {PERIODOS_ESTADISTICAS.map((periodo) => (
          <Chip
            key={periodo}
            etiqueta={t.periodos[periodo]}
            seleccionado={filtros.periodo === periodo}
            alPresionar={() =>
              cambiar(
                periodo === 'rango'
                  ? { periodo }
                  : { periodo: periodo === 'mes' ? null : periodo, desde: null, hasta: null },
              )
            }
            data-testid={`periodo-${periodo}`}
          />
        ))}
      </div>
      {filtros.periodo === 'rango' ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1">
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.desde}</span>
              <SelectorFecha
                value={desde}
                onChange={(fecha) => cambiar({ desde: fecha })}
                zonaHoraria={zonaHoraria}
                aria-label={t.desde}
                aria-invalid={error !== null && error !== t.elegirRango}
              />
            </label>
            <label className="grid gap-1">
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.hasta}</span>
              <SelectorFecha
                value={hasta}
                onChange={(fecha) => cambiar({ hasta: fecha })}
                zonaHoraria={zonaHoraria}
                minFecha={desde || undefined}
                aria-label={t.hasta}
                aria-invalid={error !== null && error !== t.elegirRango}
              />
            </label>
          </div>
          {error ? (
            <p
              role={error === t.elegirRango ? undefined : 'alert'}
              data-testid="error-rango"
              className={cn(
                tipografia.textoChico,
                error === t.elegirRango ? 'text-texto-secundario' : 'text-error',
              )}
            >
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
      {barberos.length > 1 ? (
        <div role="group" aria-label={t.filtroBarbero} className="flex flex-wrap gap-2">
          <Chip
            etiqueta={t.todos}
            seleccionado={!filtros.barberoId}
            alPresionar={() => cambiar({ barbero: null })}
            data-testid="barbero-todos"
          />
          {barberos.map((barbero) => (
            <Chip
              key={barbero.id}
              etiqueta={barbero.nombreVisible}
              seleccionado={filtros.barberoId === barbero.id}
              alPresionar={() => cambiar({ barbero: barbero.id })}
              data-testid={`barbero-${barbero.id}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

const TONOS = {
  sube: 'text-exito',
  baja: 'text-error',
  igual: 'text-texto-secundario',
  sin: 'text-texto-secundario',
} as const;

function Indicador({
  clave,
  etiqueta,
  valor,
  delta,
  comparacion,
}: {
  clave: string;
  etiqueta: string;
  valor: string;
  delta: ReturnType<typeof textoDelta>;
  comparacion: string;
}) {
  return (
    <div data-testid={`tarjeta-${clave}`} className="grid content-start gap-0.5">
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{etiqueta}</p>
      <p className={cn(tipografia.cifra, 'text-tinta tabular-nums')}>{valor}</p>
      <p className={cn(tipografia.textoChico, 'tabular-nums', TONOS[delta.tono])}>
        {delta.tono === 'sin' ? delta.texto : `${delta.texto} ${comparacion}`}
      </p>
    </div>
  );
}

function Tarjetas({ datos }: { datos: Estadisticas }) {
  const { tarjetas } = datos;
  const comparacion = textoComparacion(datos.periodo);
  return (
    <section aria-label={t.tarjetas}>
      <Card className="py-5">
        <CardContent className="grid gap-5">
          <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            <Indicador
              clave="ingresos"
              etiqueta={t.ingresos}
              valor={`$${tarjetas.ingresos.actual}`}
              delta={textoDelta(tarjetas.ingresos, 'porcentaje')}
              comparacion={comparacion}
            />
            <Indicador
              clave="citas"
              etiqueta={t.citas}
              valor={String(tarjetas.citas.actual)}
              delta={textoDelta(tarjetas.citas, 'porcentaje')}
              comparacion={comparacion}
            />
            <Indicador
              clave="ocupacion"
              etiqueta={t.ocupacion}
              valor={`${tarjetas.ocupacion.actual} %`}
              delta={textoDelta(tarjetas.ocupacion, 'puntos')}
              comparacion={comparacion}
            />
            <Indicador
              clave="ticket"
              etiqueta={t.ticket}
              valor={`$${tarjetas.ticketPromedio.actual}`}
              delta={textoDelta(tarjetas.ticketPromedio, 'dinero')}
              comparacion={comparacion}
            />
          </div>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.notaIngresos}</p>
        </CardContent>
      </Card>
    </section>
  );
}

function puntosPorDia(porDia: Estadisticas['ingresos']['porDia']): PuntoColumna[] {
  const muchos = porDia.length > 31;
  return porDia.map((dia) => {
    const fecha = DateTime.fromISO(dia.fecha);
    const corto = `${DIAS_CORTOS[fecha.weekday - 1]} ${fecha.day}`;
    return {
      clave: dia.fecha,
      etiqueta: muchos
        ? fecha.day === 1
          ? (MESES[fecha.month - 1] ?? '').slice(0, 3)
          : ''
        : String(fecha.day),
      descripcion: `${corto} de ${MESES[fecha.month - 1]}: $${dia.total}`,
      valor: Number(dia.total),
    };
  });
}

function Ingresos({ datos }: { datos: Estadisticas }) {
  const { ingresos } = datos;
  const sinIngresos = Number(ingresos.total) === 0;
  const masAlto = ingresos.porDia.reduce<(typeof ingresos.porDia)[number] | null>(
    (mejor, dia) => (Number(dia.total) > Number(mejor?.total ?? 0) ? dia : mejor),
    null,
  );
  const fechaAlta = masAlto ? DateTime.fromISO(masAlto.fecha) : null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TarjetaSeccion
        id="titulo-por-barbero"
        titulo={t.porBarbero}
        subtitulo={t.total(ingresos.total)}
        data-testid="seccion-por-barbero"
      >
        {ingresos.porBarbero.length === 0 || sinIngresos ? (
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.sinIngresos}</p>
        ) : (
          <BarrasHorizontales
            filas={ingresos.porBarbero.map((fila) => ({
              clave: fila.barberoId,
              etiqueta: fila.nombreVisible,
              valor: Number(fila.total),
              texto: `$${fila.total}`,
            }))}
          />
        )}
      </TarjetaSeccion>
      <TarjetaSeccion id="titulo-por-metodo" titulo={t.porMetodo} data-testid="seccion-por-metodo">
        {sinIngresos ? (
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.sinIngresos}</p>
        ) : (
          <BarrasHorizontales
            filas={ingresos.porMetodo.map((fila) => ({
              clave: fila.metodo,
              etiqueta: t.metodos[fila.metodo],
              valor: Number(fila.total),
              texto: `$${fila.total}`,
            }))}
          />
        )}
      </TarjetaSeccion>
      <div className="lg:col-span-2">
        <TarjetaSeccion
          id="titulo-por-dia"
          titulo={t.porDia}
          subtitulo={
            masAlto && fechaAlta
              ? t.diaMasAlto(
                  `${DIAS_CORTOS[fechaAlta.weekday - 1]} ${fechaAlta.day}`,
                  masAlto.total,
                )
              : undefined
          }
          data-testid="seccion-por-dia"
        >
          {sinIngresos ? (
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.sinIngresos}</p>
          ) : (
            <GraficoColumnas
              puntos={puntosPorDia(ingresos.porDia)}
              etiquetaAria={t.graficoDias}
              data-testid="grafico-por-dia"
            />
          )}
        </TarjetaSeccion>
      </div>
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="grid gap-4" aria-hidden="true" data-testid="esqueleto-estadisticas">
      <Skeleton className="h-40 w-full" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
      <Skeleton className="h-56 w-full" />
    </div>
  );
}

export function EstadisticasPantalla() {
  const filtrado = useFiltrosEstadisticas();
  const zonaHoraria = useBarberiaGestion().data?.zonaHoraria ?? ZONA_POR_DEFECTO;
  const rangoIncompleto =
    filtrado.filtros.periodo === 'rango' && errorRango(filtrado.desde, filtrado.hasta) !== null;
  const estadisticas = useEstadisticas(filtrado.filtros, !rangoIncompleto);

  let cuerpo: React.ReactNode;
  if (rangoIncompleto) {
    cuerpo = null;
  } else if (estadisticas.isError) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void estadisticas.refetch()}
      />
    );
  } else if (!estadisticas.data) {
    cuerpo = <Esqueleto />;
  } else {
    const datos = estadisticas.data;
    cuerpo = (
      <div
        className={cn('grid gap-4', estadisticas.isPlaceholderData && 'opacity-60')}
        aria-busy={estadisticas.isFetching}
      >
        <p
          data-testid="periodo-actual"
          className={cn(tipografia.textoChico, 'text-texto-secundario')}
        >
          {t.comparado(
            etiquetaRango(datos.periodo.desde, datos.periodo.hasta),
            etiquetaRango(datos.periodo.anteriorDesde, datos.periodo.anteriorHasta),
          )}
        </p>
        <Tarjetas datos={datos} />
        <Ingresos datos={datos} />
      </div>
    );
  }

  return (
    <Pagina titulo={t.titulo} ancho="ancho">
      <Filtros {...filtrado} zonaHoraria={zonaHoraria} />
      {cuerpo}
    </Pagina>
  );
}
