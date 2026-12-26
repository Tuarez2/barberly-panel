// Tres tarjetas a la misma altura del Resumen (D-156, T10.362):
// 1. Citas de hoy: total sin canceladas, atendidas · quedan (= porAtender - porCerrar), por cerrar, no vino.
// 2. Dinero de hoy: cobrado (anticipos + local) de $X esperados + 3 líneas y nota "De las citas de hoy".
// 3. Ocupación: porcentaje y "X h Y min de Z h", o "Sin horario hoy" sin minutos laborables.
import { Calendar, DollarSign, Gauge } from 'lucide-react';

import type { ResumenDia } from '@/api/contrato';
import { Card, CardContent } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const m = textos.resumen.metricas;

export function aCentavos(textoDecimal: string): number {
  const limpio = textoDecimal.trim();
  const negativo = limpio.startsWith('-');
  const sinSigno = negativo ? limpio.slice(1) : limpio;
  const [entero = '0', dec = '0'] = sinSigno.split('.');
  const centavos = Number(entero) * 100 + Number(dec.padEnd(2, '0').slice(0, 2));
  if (!Number.isFinite(centavos)) return 0;
  return negativo ? -centavos : centavos;
}

export function centavosADecimal(centavos: number): string {
  const signo = centavos < 0 ? '-' : '';
  const abs = Math.abs(Math.round(centavos));
  const enteros = Math.floor(abs / 100);
  const dec = String(abs % 100).padStart(2, '0');
  return `${signo}${enteros}.${dec}`;
}

export function formatearDuracionMinutos(minutos: number): string {
  const total = Math.max(0, Math.round(minutos));
  const horas = Math.floor(total / 60);
  const resto = total % 60;
  if (horas === 0) return `${resto} min`;
  if (resto === 0) return `${horas} h`;
  return `${horas} h ${resto} min`;
}

export function contarCitasDelDia(citas: ResumenDia['citas']): number {
  return citas.completadas + citas.ausentes + citas.porAtender;
}

interface Props {
  resumen: ResumenDia;
  className?: string;
}

export function TarjetasMetricasResumen({ resumen, className }: Props) {
  const { citas, dinero, ocupacion, ocupacionMinutos } = resumen;
  const citasDeHoy = contarCitasDelDia(citas);
  const quedan = Math.max(0, citas.porAtender - citas.porCerrar);

  const cobradoHoy = centavosADecimal(
    aCentavos(dinero.anticiposCobrados) + aCentavos(dinero.cobradoEnLocal),
  );

  return (
    <div
      data-testid="tarjetas-resumen"
      className={cn(
        'grid min-w-0 grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]',
        className,
      )}
    >
      {/* 1. Citas de hoy */}
      <Card data-testid="metrica-citas" className="h-full gap-2 py-4">
        <CardContent className="flex h-full flex-col gap-1.5 px-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className={cn(tipografia.textoChico, 'font-medium text-texto-secundario')}>
              {m.citas}
            </h2>
            <Calendar
              aria-hidden="true"
              strokeWidth={1.75}
              className="size-4 shrink-0 text-texto-secundario"
            />
          </div>
          <p className={cn(tipografia.cifra, 'text-tinta')}>{citasDeHoy}</p>
          <div className="grid gap-1">
            <p
              className={cn(
                tipografia.textoChico,
                'flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-texto-secundario tabular-nums',
              )}
            >
              <span className="whitespace-nowrap">{m.atendidas(citas.completadas)}</span>{' '}
              <span aria-hidden="true">·</span>{' '}
              <span className="whitespace-nowrap">{m.quedan(quedan)}</span>
            </p>
            {citas.porCerrar > 0 || citas.ausentes > 0 ? (
              <p
                className={cn(
                  tipografia.textoChico,
                  'flex flex-wrap gap-x-2 gap-y-0.5 tabular-nums',
                )}
              >
                {citas.porCerrar > 0 ? (
                  <span className="font-medium text-aviso">{m.porCerrar(citas.porCerrar)}</span>
                ) : null}
                {citas.ausentes > 0 ? (
                  <span className="text-texto-secundario">{m.noVino(citas.ausentes)}</span>
                ) : null}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* 2. Dinero de hoy */}
      <Card data-testid="metrica-dinero" className="h-full gap-2 py-4">
        <CardContent className="flex h-full flex-col gap-2 px-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className={cn(tipografia.textoChico, 'font-medium text-texto-secundario')}>
              {m.dinero}
            </h2>
            <DollarSign
              aria-hidden="true"
              strokeWidth={1.75}
              className="size-4 shrink-0 text-texto-secundario"
            />
          </div>
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className={cn(tipografia.cifra, 'text-tinta')}>${cobradoHoy}</p>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
              {m.deEsperados(dinero.esperado)}
            </p>
          </div>
          <dl className="grid gap-1 border-t border-borde pt-2 text-texto-secundario">
            <div className="flex items-center justify-between gap-2">
              <dt className={cn(tipografia.textoChico, 'whitespace-nowrap')}>
                {m.anticiposCobrados}
              </dt>
              <dd
                className={cn(
                  tipografia.textoChico,
                  'shrink-0 font-medium text-tinta tabular-nums',
                )}
              >
                ${dinero.anticiposCobrados}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className={cn(tipografia.textoChico, 'whitespace-nowrap')}>{m.cobradoEnLocal}</dt>
              <dd
                className={cn(
                  tipografia.textoChico,
                  'shrink-0 font-medium text-tinta tabular-nums',
                )}
              >
                ${dinero.cobradoEnLocal}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className={cn(tipografia.textoChico, 'whitespace-nowrap')}>{m.porCobrar}</dt>
              <dd
                className={cn(
                  tipografia.textoChico,
                  'shrink-0 font-medium text-tinta tabular-nums',
                )}
              >
                ${dinero.porCobrar}
              </dd>
            </div>
          </dl>
          <p className={cn(tipografia.textoChico, 'text-xs text-texto-secundario')}>
            {m.notaDinero}
          </p>
        </CardContent>
      </Card>

      {/* 3. Ocupación */}
      <Card data-testid="metrica-ocupacion" className="h-full gap-2 py-4">
        <CardContent className="flex h-full flex-col gap-1.5 px-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className={cn(tipografia.textoChico, 'font-medium text-texto-secundario')}>
              {m.ocupacion}
            </h2>
            <Gauge
              aria-hidden="true"
              strokeWidth={1.75}
              className="size-4 shrink-0 text-texto-secundario"
            />
          </div>
          {ocupacionMinutos.laborables === 0 ? (
            <p className={cn(tipografia.cuerpoFuerte, 'pt-1 text-texto-secundario')}>
              {m.sinHorarioHoy}
            </p>
          ) : (
            <>
              <p className={cn(tipografia.cifra, 'text-tinta')}>{ocupacion} %</p>
              <p className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
                {m.deLaborables(
                  formatearDuracionMinutos(ocupacionMinutos.reservados),
                  formatearDuracionMinutos(ocupacionMinutos.laborables),
                )}
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
