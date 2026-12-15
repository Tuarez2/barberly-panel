// Graficos de /estadisticas (E5.C, D-85): SVG y divs puros, sin dependencias. Cada grafico tiene su
// texto accesible (lista con valores o titulo por barra); el color nunca es la unica senal.
import type { ReactNode } from 'react';

import { Card, CardContent } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { cn } from '@/utilidades/cn';

export function TarjetaSeccion({
  id,
  titulo,
  subtitulo,
  children,
  'data-testid': testId,
}: {
  id: string;
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
  'data-testid'?: string;
}) {
  return (
    <section aria-labelledby={id} data-testid={testId}>
      <Card className="h-full py-5">
        <CardContent className="grid content-start gap-3">
          <div>
            <h2 id={id} className={cn(tipografia.subtitulo, 'text-tinta')}>
              {titulo}
            </h2>
            {subtitulo ? (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
                {subtitulo}
              </p>
            ) : null}
          </div>
          {children}
        </CardContent>
      </Card>
    </section>
  );
}

export interface FilaBarra {
  clave: string;
  etiqueta: string;
  valor: number;
  texto: string;
}

// Barras horizontales como lista: el lector de pantalla lee "Etiqueta, texto".
// `escala` fija el 100 % (p. ej. 100 para porcentajes); por defecto, el valor mas alto.
export function BarrasHorizontales({
  filas,
  escala,
  'data-testid': testId,
}: {
  filas: FilaBarra[];
  escala?: number;
  'data-testid'?: string;
}) {
  const maximo = escala ?? Math.max(...filas.map((fila) => fila.valor), 0);
  return (
    <ul className="grid gap-3" data-testid={testId}>
      {filas.map((fila) => {
        const ancho =
          maximo > 0
            ? Math.min(100, Math.max(fila.valor > 0 ? 2 : 0, (fila.valor / maximo) * 100))
            : 0;
        return (
          <li key={fila.clave} className="grid gap-1.5" data-testid={`barra-${fila.clave}`}>
            <div className="flex items-baseline justify-between gap-3">
              <span className={cn(tipografia.textoChico, 'min-w-0 truncate text-tinta')}>
                {fila.etiqueta}
              </span>
              <span
                className={cn(tipografia.textoChico, 'shrink-0 text-texto-secundario tabular-nums')}
              >
                {fila.texto}
              </span>
            </div>
            <div aria-hidden="true" className="h-2.5 w-full overflow-hidden rounded-full bg-fondo">
              <div className="h-full rounded-full bg-primario" style={{ width: `${ancho}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export interface PuntoColumna {
  clave: string;
  etiqueta: string; // bajo la barra ('' para no mostrar)
  descripcion: string; // titulo accesible de la barra
  valor: number;
}

// Columnas verticales en SVG (ingresos por dia). Con muchas barras solo se rotulan algunas.
export function GraficoColumnas({
  puntos,
  etiquetaAria,
  'data-testid': testId,
}: {
  puntos: PuntoColumna[];
  etiquetaAria: string;
  'data-testid'?: string;
}) {
  const alto = 160;
  const margenArriba = 8;
  const margenAbajo = 24;
  const altoUtil = alto - margenArriba - margenAbajo;
  const maximo = Math.max(...puntos.map((punto) => punto.valor), 0);
  const anchoPct = 100 / Math.max(puntos.length, 1);
  return (
    <svg
      width="100%"
      height={alto}
      role="img"
      aria-label={etiquetaAria}
      data-testid={testId}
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
      {puntos.map((punto, indice) => {
        const altura =
          maximo > 0 && punto.valor > 0 ? Math.max(3, (punto.valor / maximo) * altoUtil) : 0;
        return (
          <svg
            key={punto.clave}
            x={`${indice * anchoPct}%`}
            y={0}
            width={`${anchoPct}%`}
            height={alto}
            className="overflow-visible"
          >
            <title>{punto.descripcion}</title>
            {altura > 0 ? (
              <rect
                x="18%"
                y={margenArriba + altoUtil - altura}
                width="64%"
                height={altura}
                rx={2}
                fill="var(--color-primario)"
              />
            ) : null}
            {punto.etiqueta ? (
              <text
                x="50%"
                y={alto - 6}
                textAnchor="middle"
                fontSize="11"
                fill="var(--color-texto-secundario)"
              >
                {punto.etiqueta}
              </text>
            ) : null}
          </svg>
        );
      })}
    </svg>
  );
}
