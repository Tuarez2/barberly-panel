// Ruta /estadisticas (E5.C, T6.4: EST-01 a EST-03, HU-EST-01, RN-38, D-85). Filtros de periodo y
// barbero en la URL, tarjetas comparadas con el periodo anterior e ingresos por barbero, dia y
// metodo. Todo lo calcula la API en la zona de la barberia; el panel solo presenta.
import { Download } from 'lucide-react';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ErrorApi, pedir } from '@/api/cliente';
import { useSuscripcion } from '@/api/suscripcion';
import { DisponibleEnPro } from './suscripcion';

import type { Estadisticas, EstadisticasBasicas } from '@/api/contrato';
import { PERIODOS_ESTADISTICAS } from '@/api/contrato';
import {
  descargarArchivo,
  exportarEstadisticas,
  type FiltrosEstadisticas,
  useDemanda,
  useEstadisticas,
} from '@/api/estadisticas';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { avisarError } from '@/componentes/avisos';
import { Chip } from '@/componentes/chip';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { SelectorFecha } from '@/componentes/selector-fecha';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { cn } from '@/utilidades/cn';

import {
  BarrasHorizontales,
  GraficoColumnas,
  type PuntoColumna,
  TarjetaSeccion,
} from './estadisticas-graficos';
import { Demanda } from './estadisticas-demanda';
import { ResumenSemanal } from './estadisticas-resumen';
import {
  DIAS_CORTOS,
  errorRango,
  etiquetaRango,
  MESES,
  textoComparacion,
  textoDelta,
  useFiltrosEstadisticas,
} from './estadisticas-utilidades';

const t = textos.estadisticas;
const ZONA_POR_DEFECTO = 'America/Guayaquil';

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

function EsqueletoDemanda() {
  return (
    <div className="grid gap-4 lg:grid-cols-2" aria-hidden="true" data-testid="esqueleto-demanda">
      {Array.from({ length: 4 }, (_, indice) => (
        <Skeleton key={indice} className="h-56 w-full" />
      ))}
    </div>
  );
}

// EST-08: descarga el CSV del mismo periodo y barbero que se ve en pantalla.
function BotonExportar({
  filtros,
  periodo,
  deshabilitado,
}: {
  filtros: FiltrosEstadisticas;
  periodo: Estadisticas['periodo'] | undefined;
  deshabilitado: boolean;
}) {
  const { barberiaId } = useBarberiaActiva();
  const [exportando, setExportando] = useState(false);
  const exportar = async () => {
    if (!barberiaId) return;
    setExportando(true);
    try {
      const archivo = await exportarEstadisticas(barberiaId, filtros);
      const nombre = periodo
        ? `estadisticas-${periodo.desde}-${periodo.hasta}.csv`
        : 'estadisticas.csv';
      descargarArchivo(archivo, nombre);
    } catch {
      avisarError(t.errorExportar);
    } finally {
      setExportando(false);
    }
  };
  return (
    <Button
      type="button"
      variant="outline"
      onClick={() => void exportar()}
      disabled={deshabilitado || exportando || !barberiaId}
      data-testid="boton-exportar"
    >
      <Download aria-hidden="true" strokeWidth={1.75} className="size-4" />
      {exportando ? t.exportando : t.exportar}
    </Button>
  );
}

function EstadisticasDelMes({ barberiaId }: { barberiaId: string }) {
  const consulta = useQuery({
    queryKey: ['estadisticas-basicas', barberiaId],
    queryFn: async ({ signal }) => {
      const { datos } = await pedir<EstadisticasBasicas | Estadisticas>(
        `/barberias/${encodeURIComponent(barberiaId)}/estadisticas?periodo=mes`,
        { autenticado: true, senal: signal },
      );
      return 'tarjetas' in datos
        ? { citas: datos.tarjetas.citas.actual, ingresos: datos.tarjetas.ingresos.actual }
        : datos;
    },
  });
  const datos = consulta.data;
  return (
    <Pagina titulo={t.titulo} ancho="ancho">
      <Card>
        <CardContent className="grid gap-3 py-5">
          <h2 className={tipografia.titulo}>{textos.suscripcion.estadisticasDelMes}</h2>
          {consulta.isError ? (
            <EstadoError
              mensaje={t.error}
              textoReintentar={t.reintentar}
              alReintentar={() => void consulta.refetch()}
            />
          ) : null}
          {consulta.isPending ? <Skeleton className="h-16 w-full" /> : null}
          {datos ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt>{textos.suscripcion.citas}</dt>
                <dd className="font-semibold">{datos.citas}</dd>
              </div>
              <div>
                <dt>{textos.suscripcion.ingresos}</dt>
                <dd className="font-semibold">{t.total(datos.ingresos)}</dd>
              </div>
            </dl>
          ) : null}
        </CardContent>
      </Card>
      <DisponibleEnPro />
    </Pagina>
  );
}

export function EstadisticasPantalla() {
  const { barberiaId } = useBarberiaActiva();
  const plan = useSuscripcion(barberiaId);
  if (barberiaId && plan.data && !plan.data.funcionalidades.includes('ESTADISTICAS_AVANZADAS')) {
    return <EstadisticasDelMes barberiaId={barberiaId} />;
  }
  return <EstadisticasPro />;
}

function EstadisticasPro() {
  const { barberiaId } = useBarberiaActiva();
  const filtrado = useFiltrosEstadisticas();
  const zonaHoraria = useBarberiaGestion().data?.zonaHoraria ?? ZONA_POR_DEFECTO;
  const rangoIncompleto =
    filtrado.filtros.periodo === 'rango' && errorRango(filtrado.desde, filtrado.hasta) !== null;
  const estadisticas = useEstadisticas(filtrado.filtros, !rangoIncompleto);
  const demanda = useDemanda(filtrado.filtros, !rangoIncompleto);

  if (
    estadisticas.error instanceof ErrorApi &&
    estadisticas.error.codigo === 'PLAN_PRO_REQUERIDO'
  ) {
    return (
      <Pagina titulo={t.titulo}>
        <DisponibleEnPro />
      </Pagina>
    );
  }
  if (barberiaId && estadisticas.data && typeof estadisticas.data.ingresos === 'string') {
    return <EstadisticasDelMes barberiaId={barberiaId} />;
  }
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
        {demanda.isError ? (
          <EstadoError
            mensaje={t.errorDemanda}
            textoReintentar={t.reintentar}
            alReintentar={() => void demanda.refetch()}
          />
        ) : demanda.data ? (
          <Demanda datos={demanda.data} filtradoPorBarbero={Boolean(filtrado.filtros.barberoId)} />
        ) : (
          <EsqueletoDemanda />
        )}
      </div>
    );
  }

  return (
    <Pagina
      titulo={t.titulo}
      ancho="ancho"
      acciones={
        <BotonExportar
          filtros={filtrado.filtros}
          periodo={estadisticas.data?.periodo}
          deshabilitado={rangoIncompleto}
        />
      }
    >
      <ResumenSemanal />
      <Filtros {...filtrado} zonaHoraria={zonaHoraria} />
      {cuerpo}
    </Pagina>
  );
}
