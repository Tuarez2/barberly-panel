// Bloque compacto "Últimos 7 días" del Resumen (D-156, T10.362, T10.363):
// - Una frase comparativa arriba ("Llevas $320, $45 más que la semana pasada a esta hora"); una
//   baja va en texto neutro, sin rojo de alarma.
// - Barra de Hoy en curso:
//   - Ingresos: parte llena = cobrado (anticipos + local), parte hueca hasta dinero.esperado.
//   - Citas (ajuste 6): parte llena = completadas + ausentes, parte hueca hasta + porAtender.
//   - Etiqueta "Hoy" en el eje X.
// - Fondo deslizante en el selector Ingresos/Citas (duracionBase, curvaSalida, sin rebote).
// - Las barras crecen solo en la primera carga (nunca en actualizaciones ni conteo de números).
// - Enlace "Ver estadísticas" hacia /estadisticas.
import { DateTime } from 'luxon';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import type { ResumenDia } from '@/api/contrato';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { aCentavos, centavosADecimal, contarCitasDelDia } from './resumen-metricas';

const s = textos.resumen.semana;
const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

function etiquetaDiaCorto(fecha: string): string {
  const dia = DateTime.fromISO(fecha, { zone: 'UTC' });
  if (!dia.isValid) return fecha.slice(-2);
  return DIAS_CORTOS[dia.weekday - 1] ?? fecha.slice(-2);
}

function formatearMontoFrase(centavos: number): string {
  const abs = Math.abs(Math.round(centavos));
  if (abs % 100 === 0) return `$${Math.floor(abs / 100)}`;
  return `$${centavosADecimal(abs)}`;
}

interface FraseComparativa {
  texto: string;
  clase: string;
}

function construirFrase(resumen: ResumenDia, modo: 'ingresos' | 'citas'): FraseComparativa {
  const comp = resumen.comparacionSemanaAnterior;
  if (modo === 'ingresos') {
    const actual = aCentavos(comp.ingresosActual);
    const anterior = aCentavos(comp.ingresosAnterior);
    const diff = actual - anterior;
    if (actual === 0 && anterior === 0) {
      return { texto: s.sinDatos, clase: 'text-texto-secundario' };
    }
    if (anterior === 0) {
      return {
        texto: s.fraseIngresosSinAnterior(formatearMontoFrase(actual)),
        clase: 'text-tinta',
      };
    }
    if (diff > 0) {
      return {
        texto: s.fraseIngresosMas(formatearMontoFrase(actual), formatearMontoFrase(diff)),
        clase: 'text-tinta',
      };
    }
    if (diff < 0) {
      return {
        texto: s.fraseIngresosMenos(formatearMontoFrase(actual), formatearMontoFrase(diff)),
        clase: 'text-texto-secundario',
      };
    }
    return {
      texto: s.fraseIngresosIgual(formatearMontoFrase(actual)),
      clase: 'text-texto-secundario',
    };
  }

  const actual = comp.citasActual;
  const anterior = comp.citasAnterior;
  const diff = actual - anterior;
  if (actual === 0 && anterior === 0) {
    return { texto: s.sinDatos, clase: 'text-texto-secundario' };
  }
  if (anterior === 0) {
    return { texto: s.fraseCitasSinAnterior(actual), clase: 'text-tinta' };
  }
  if (diff > 0) {
    return { texto: s.fraseCitasMas(actual, diff), clase: 'text-tinta' };
  }
  if (diff < 0) {
    return { texto: s.fraseCitasMenos(actual, Math.abs(diff)), clase: 'text-texto-secundario' };
  }
  return { texto: s.fraseCitasIgual(actual), clase: 'text-texto-secundario' };
}

interface Props {
  barberiaId: string;
  resumen: ResumenDia;
  className?: string;
}

export function GraficoSemanalResumen({ barberiaId, resumen, className }: Props) {
  const [modo, setModo] = useState<'ingresos' | 'citas'>('ingresos');
  // Solo anima la entrada de barras una vez por barbería (primera carga), nunca en refrescos.
  const animadoPara = useRef<string | null>(null);
  const [animarBarras, setAnimarBarras] = useState(true);

  useEffect(() => {
    if (animadoPara.current === barberiaId) return;
    animadoPara.current = barberiaId;
    const id = setTimeout(() => setAnimarBarras(false), 320);
    return () => clearTimeout(id);
  }, [barberiaId]);

  const serie = resumen.serieSemanal;
  if (!serie || serie.length === 0) return null;

  const cobradoHoyCentavos =
    aCentavos(resumen.dinero.anticiposCobrados) + aCentavos(resumen.dinero.cobradoEnLocal);
  const esperadoHoyCentavos = aCentavos(resumen.dinero.esperado);
  const cobradoHoy = cobradoHoyCentavos / 100;
  const esperadoHoy = esperadoHoyCentavos / 100;
  const citasLlenasHoy = resumen.citas.completadas + resumen.citas.ausentes;
  const citasTotalHoy = contarCitasDelDia(resumen.citas);
  const detalleHoy =
    modo === 'ingresos'
      ? s.barraHoyIngresos(
          formatearMontoFrase(cobradoHoyCentavos),
          formatearMontoFrase(esperadoHoyCentavos),
        )
      : s.barraHoyCitas(citasLlenasHoy, citasTotalHoy);

  const puntos = serie.map((punto) => {
    const esHoy = punto.fecha === resumen.fecha;
    if (modo === 'ingresos') {
      const lleno = esHoy ? cobradoHoy : aCentavos(punto.ingresos) / 100;
      const total = esHoy ? Math.max(lleno, esperadoHoy) : lleno;
      return { punto, esHoy, lleno, total };
    }
    const lleno = esHoy ? citasLlenasHoy : punto.citas;
    const total = esHoy ? Math.max(lleno, citasTotalHoy) : lleno;
    return { punto, esHoy, lleno, total };
  });

  const maximo = Math.max(...puntos.map((p) => p.total), 1);
  const alto = 136;
  const margenArriba = 20;
  const margenAbajo = 24;
  const altoUtil = alto - margenArriba - margenAbajo;
  const anchoColumnaPct = 100 / puntos.length;
  const frase = construirFrase(resumen, modo);

  return (
    <section
      aria-labelledby="titulo-semana"
      className={cn('grid min-w-0 content-start gap-2', className)}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h2 id="titulo-semana" className={cn(tipografia.subtitulo, 'text-tinta')}>
          {s.titulo}
        </h2>
        <div
          data-testid="controles-semana"
          className="flex w-full flex-wrap items-center justify-between gap-x-1.5 gap-y-1 sm:w-auto sm:flex-nowrap sm:gap-2"
        >
          <div
            role="group"
            aria-label={s.titulo}
            data-testid="selector-modo-semana"
            className="relative grid shrink-0 grid-cols-2 rounded-boton border border-borde bg-fondo p-0.5"
          >
            <span
              aria-hidden="true"
              data-testid="fondo-deslizante-semana"
              className="sin-transicion-reducida pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-chico bg-superficie transition-transform duration-(--duracion-base) ease-(--curva-salida)"
              style={{ transform: modo === 'citas' ? 'translateX(100%)' : 'translateX(0%)' }}
            />
            <button
              type="button"
              aria-pressed={modo === 'ingresos'}
              data-testid="grafico-modo-ingresos"
              onClick={() => setModo('ingresos')}
              className={cn(
                tipografia.textoChico,
                'relative z-10 min-h-9 cursor-pointer rounded-chico px-2 font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-inset sm:px-3',
                modo === 'ingresos' ? 'text-tinta' : 'text-texto-secundario hover:text-tinta',
              )}
            >
              {s.ingresos}
            </button>
            <button
              type="button"
              aria-pressed={modo === 'citas'}
              data-testid="grafico-modo-citas"
              onClick={() => setModo('citas')}
              className={cn(
                tipografia.textoChico,
                'relative z-10 min-h-9 cursor-pointer rounded-chico px-2 font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-inset sm:px-3',
                modo === 'citas' ? 'text-tinta' : 'text-texto-secundario hover:text-tinta',
              )}
            >
              {s.citas}
            </button>
          </div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="shrink-0 px-1.5 whitespace-nowrap text-tinta sm:px-2"
          >
            <Link to="/estadisticas">{s.verEstadisticas}</Link>
          </Button>
        </div>
      </div>

      <Card data-testid="grafico-semanal" className="py-4">
        <CardContent className="grid min-w-0 gap-3">
          <p
            data-testid="frase-comparativa-semana"
            className={cn(tipografia.textoChico, 'tabular-nums', frase.clase)}
          >
            {frase.texto}
          </p>

          <svg
            width="100%"
            height={alto}
            role="img"
            aria-label={s.etiquetaGrafico(modo === 'ingresos' ? s.ingresos : s.citas)}
            className="block w-full overflow-visible"
          >
            <line
              x1="0%"
              y1={margenArriba + altoUtil}
              x2="100%"
              y2={margenArriba + altoUtil}
              stroke="var(--color-borde)"
              strokeWidth="1"
            />
            {puntos.map(({ punto, esHoy, lleno, total }, indice) => {
              const alturaTotal = total > 0 ? Math.max(4, (total / maximo) * altoUtil) : 2;
              const alturaLlena =
                lleno > 0 ? Math.max(4, Math.min(alturaTotal, (lleno / maximo) * altoUtil)) : 0;
              const yTotal = margenArriba + altoUtil - alturaTotal;
              const yLlena = margenArriba + altoUtil - alturaLlena;
              const etiqueta = esHoy ? s.hoy : etiquetaDiaCorto(punto.fecha);
              const textoValor =
                total > 0
                  ? modo === 'ingresos'
                    ? `$${Math.round(esHoy ? lleno : total)}`
                    : String(esHoy ? lleno : total)
                  : '';

              return (
                <svg
                  key={punto.fecha}
                  x={`${indice * anchoColumnaPct}%`}
                  y={0}
                  width={`${anchoColumnaPct}%`}
                  height={alto}
                  role={esHoy ? 'img' : undefined}
                  aria-label={esHoy ? `${s.hoy}: ${detalleHoy}` : undefined}
                  data-testid={esHoy ? 'columna-hoy' : undefined}
                  className="overflow-visible"
                >
                  <title>
                    {esHoy
                      ? detalleHoy
                      : `${etiqueta} (${punto.fecha}): $${punto.ingresos} · ${punto.citas} citas`}
                  </title>
                  {esHoy ? (
                    <>
                      {/* Parte hueca hasta lo esperado/porAtender hoy */}
                      {total > 0 ? (
                        <rect
                          x="22%"
                          y={yTotal}
                          width="56%"
                          height={alturaTotal}
                          rx={4}
                          fill="var(--color-primario)"
                          fillOpacity={0.12}
                          stroke="var(--color-primario)"
                          strokeWidth="1.25"
                          strokeDasharray={total > lleno ? '3 2' : undefined}
                          data-testid="barra-hoy-esperado"
                          className={cn(animarBarras && 'resumen-barra-entrada')}
                        />
                      ) : (
                        <rect
                          x="22%"
                          y={margenArriba + altoUtil - 2}
                          width="56%"
                          height={2}
                          rx={1}
                          fill="var(--color-borde)"
                        />
                      )}
                      {/* Parte llena: cobrado hoy o atendidas+ausentes hoy */}
                      {alturaLlena > 0 ? (
                        <rect
                          x="22%"
                          y={yLlena}
                          width="56%"
                          height={alturaLlena}
                          rx={4}
                          fill="var(--color-primario)"
                          data-testid="barra-hoy-real"
                          className={cn(animarBarras && 'resumen-barra-entrada')}
                        />
                      ) : null}
                    </>
                  ) : (
                    <rect
                      x="22%"
                      y={yTotal}
                      width="56%"
                      height={alturaTotal}
                      rx={4}
                      fill={total > 0 ? 'var(--color-tinta)' : 'var(--color-borde)'}
                      fillOpacity={total > 0 ? 0.78 : 0.6}
                      className={cn(animarBarras && 'resumen-barra-entrada')}
                    />
                  )}
                  {textoValor ? (
                    <text
                      x="50%"
                      y={yTotal - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--color-texto-secundario)"
                      data-testid={esHoy ? 'etiqueta-valor-hoy' : undefined}
                    >
                      {textoValor}
                    </text>
                  ) : null}
                  <text
                    x="50%"
                    y={alto - 6}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight={esHoy ? '600' : '400'}
                    fill={esHoy ? 'var(--color-tinta)' : 'var(--color-texto-secundario)'}
                  >
                    {etiqueta}
                  </text>
                </svg>
              );
            })}
          </svg>
        </CardContent>
      </Card>
    </section>
  );
}
