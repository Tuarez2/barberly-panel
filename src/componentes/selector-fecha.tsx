// Selector de fecha propio del panel (ADM-07, RN-38): calendario en la zonaHoraria de la barbería,
// marcas para días con citas, navegación completa por teclado (flechas, Inicio/Fin, RePág/AvPág,
// Enter y Escape con retorno de foco al botón) y fecha mínima opcional.
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { DateTime } from 'luxon';
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { hoyEnBarberia } from '@/utilidades/zona-horaria';

const FORMATO_FECHA = 'yyyy-MM-dd';
const DIAS_SEMANA_CORTOS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'] as const;
const DIAS_SEMANA_LARGOS = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;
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
const MESES_TITULO = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const t = textos.selectorFecha;

export interface RangoMes {
  desde: string;
  hasta: string;
}

export function rangoMesDeFecha(fecha: string, zonaHoraria: string): RangoMes {
  const base = DateTime.fromISO(fecha, { zone: zonaHoraria });
  const valido = base.isValid
    ? base
    : DateTime.fromISO(hoyEnBarberia(zonaHoraria), { zone: zonaHoraria });
  return {
    desde: valido.startOf('month').toFormat(FORMATO_FECHA),
    hasta: valido.endOf('month').toFormat(FORMATO_FECHA),
  };
}

function primerDiaDeMes(fecha: string, zonaHoraria: string): string {
  return rangoMesDeFecha(fecha, zonaHoraria).desde;
}

function esFechaValida(fecha: string, zonaHoraria: string): boolean {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(fecha) && DateTime.fromISO(fecha, { zone: zonaHoraria }).isValid
  );
}

function etiquetaBoton(fecha: string, zonaHoraria: string): string {
  if (!esFechaValida(fecha, zonaHoraria)) return t.sinFecha;
  const dia = DateTime.fromISO(fecha, { zone: zonaHoraria });
  return `${dia.day} de ${MESES[dia.month - 1]} de ${dia.year}`;
}

export function etiquetaAriaDia(fecha: string, zonaHoraria: string, citas: number): string {
  const dia = DateTime.fromISO(fecha, { zone: zonaHoraria });
  const base = `${DIAS_SEMANA_LARGOS[dia.weekday - 1]} ${dia.day} de ${MESES[dia.month - 1]}`;
  if (citas <= 0) return base;
  return `${base}, ${citas === 1 ? t.unaCita : t.variasCitas(citas)}`;
}

interface CeldaDia {
  fecha: string;
  numero: number;
}

function celdasDelMes(
  mesIso: string,
  zonaHoraria: string,
): {
  titulo: string;
  huecosIniciales: number;
  dias: CeldaDia[];
} {
  const inicio = DateTime.fromISO(mesIso, { zone: zonaHoraria }).startOf('month');
  const totalDias = inicio.daysInMonth ?? 30;
  const dias: CeldaDia[] = [];
  for (let n = 1; n <= totalDias; n++) {
    const d = inicio.set({ day: n });
    dias.push({ fecha: d.toFormat(FORMATO_FECHA), numero: n });
  }
  return {
    titulo: `${MESES_TITULO[inicio.month - 1]} ${inicio.year}`,
    huecosIniciales: inicio.weekday - 1,
    dias,
  };
}

export interface PropsSelectorFecha {
  id?: string;
  value: string;
  onChange: (fecha: string) => void;
  zonaHoraria: string;
  minFecha?: string;
  citasPorFecha?: Record<string, number>;
  alCambiarMes?: (rango: RangoMes) => void;
  disabled?: boolean;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  className?: string;
}

export function SelectorFecha({
  id,
  value,
  onChange,
  zonaHoraria,
  minFecha,
  citasPorFecha,
  alCambiarMes,
  disabled,
  className,
  ...aria
}: PropsSelectorFecha) {
  const idAuto = useId();
  const idTitulo = `${id ?? idAuto}-mes`;
  const botonRef = useRef<HTMLButtonElement>(null);
  const diasRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const restaurarFocoRef = useRef(false);

  const hoy = hoyEnBarberia(zonaHoraria);
  const fechaInicial = useMemo(() => {
    const candidata = esFechaValida(value, zonaHoraria) ? value : hoy;
    if (minFecha && candidata < minFecha) return minFecha;
    return candidata;
  }, [hoy, minFecha, value, zonaHoraria]);

  const [abierto, setAbierto] = useState(false);
  const [mesVisible, setMesVisible] = useState(() => primerDiaDeMes(fechaInicial, zonaHoraria));
  const [fechaEnfocada, setFechaEnfocada] = useState(fechaInicial);
  const enfocarDiaRef = useRef(false);

  const calendario = useMemo(
    () => celdasDelMes(mesVisible, zonaHoraria),
    [mesVisible, zonaHoraria],
  );

  useEffect(() => {
    if (!abierto || !enfocarDiaRef.current) return;
    enfocarDiaRef.current = false;
    diasRef.current.get(fechaEnfocada)?.focus();
  }, [abierto, fechaEnfocada, mesVisible]);

  function cambiarMes(nuevoMes: string) {
    setMesVisible(nuevoMes);
    alCambiarMes?.(rangoMesDeFecha(nuevoMes, zonaHoraria));
  }

  function abrirOCerrar(siguiente: boolean) {
    if (siguiente) {
      const mes = primerDiaDeMes(fechaInicial, zonaHoraria);
      enfocarDiaRef.current = true;
      setFechaEnfocada(fechaInicial);
      setMesVisible(mes);
      alCambiarMes?.(rangoMesDeFecha(mes, zonaHoraria));
      setAbierto(true);
      return;
    }
    setAbierto(false);
    if (restaurarFocoRef.current) {
      restaurarFocoRef.current = false;
      botonRef.current?.focus();
    }
  }

  function cerrarYEnfocarBoton() {
    restaurarFocoRef.current = true;
    setAbierto(false);
    botonRef.current?.focus();
  }

  function elegir(fecha: string) {
    if (minFecha && fecha < minFecha) return;
    onChange(fecha);
    cerrarYEnfocarBoton();
  }

  function moverFoco(destino: DateTime) {
    let fecha = destino.toFormat(FORMATO_FECHA);
    if (minFecha && fecha < minFecha) fecha = minFecha;
    const mes = primerDiaDeMes(fecha, zonaHoraria);
    if (mes !== mesVisible) cambiarMes(mes);
    enfocarDiaRef.current = true;
    setFechaEnfocada(fecha);
  }

  function alTeclearDia(evento: KeyboardEvent<HTMLButtonElement>, fechaActual: string) {
    const actual = DateTime.fromISO(fechaActual, { zone: zonaHoraria });
    switch (evento.key) {
      case 'ArrowLeft':
        evento.preventDefault();
        moverFoco(actual.minus({ days: 1 }));
        break;
      case 'ArrowRight':
        evento.preventDefault();
        moverFoco(actual.plus({ days: 1 }));
        break;
      case 'ArrowUp':
        evento.preventDefault();
        moverFoco(actual.minus({ weeks: 1 }));
        break;
      case 'ArrowDown':
        evento.preventDefault();
        moverFoco(actual.plus({ weeks: 1 }));
        break;
      case 'Home':
        evento.preventDefault();
        moverFoco(actual.startOf('week'));
        break;
      case 'End':
        evento.preventDefault();
        moverFoco(actual.endOf('week'));
        break;
      case 'PageUp':
        evento.preventDefault();
        moverFoco(actual.minus({ months: 1 }));
        break;
      case 'PageDown':
        evento.preventDefault();
        moverFoco(actual.plus({ months: 1 }));
        break;
      case 'Enter':
      case ' ':
        evento.preventDefault();
        elegir(fechaActual);
        break;
      case 'Escape':
        evento.preventDefault();
        evento.stopPropagation();
        cerrarYEnfocarBoton();
        break;
      default:
        break;
    }
  }

  function irMes(delta: -1 | 1) {
    const nuevo = DateTime.fromISO(mesVisible, { zone: zonaHoraria }).plus({ months: delta });
    const mes = nuevo.startOf('month').toFormat(FORMATO_FECHA);
    cambiarMes(mes);
    const diaObjetivo =
      minFecha && mes < minFecha
        ? minFecha
        : DateTime.fromISO(fechaEnfocada, { zone: zonaHoraria })
            .set({ year: nuevo.year, month: nuevo.month })
            .toFormat(FORMATO_FECHA);
    setFechaEnfocada(minFecha && diaObjetivo < minFecha ? minFecha : diaObjetivo);
  }

  const diaTabulable = useMemo(() => {
    const enMes = calendario.dias.find(
      (celda) =>
        celda.fecha === fechaEnfocada && !(minFecha !== undefined && celda.fecha < minFecha),
    );
    if (enMes) return enMes.fecha;
    return calendario.dias.find((celda) => !(minFecha !== undefined && celda.fecha < minFecha))
      ?.fecha;
  }, [calendario.dias, fechaEnfocada, minFecha]);

  const hayLeyendaCitas = citasPorFecha !== undefined;

  return (
    <Popover open={abierto} onOpenChange={abrirOCerrar}>
      <PopoverTrigger asChild>
        <button
          ref={botonRef}
          id={id ?? idAuto}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={abierto}
          {...aria}
          className={cn(
            'cuerpo inline-flex h-11 w-full max-w-xs cursor-pointer items-center justify-between gap-3 rounded-chico border border-borde bg-superficie px-3 text-left text-tinta transition-colors outline-none focus-visible:border-primario focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-error aria-invalid:ring-error/20',
            !esFechaValida(value, zonaHoraria) && 'text-texto-secundario',
            className,
          )}
        >
          <span className="truncate">{etiquetaBoton(value, zonaHoraria)}</span>
          <Calendar
            aria-hidden="true"
            strokeWidth={1.75}
            className="size-4 shrink-0 text-texto-secundario"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-80 p-3"
        onOpenAutoFocus={(evento) => {
          evento.preventDefault();
          diasRef.current.get(fechaEnfocada)?.focus();
        }}
        onCloseAutoFocus={(evento) => {
          evento.preventDefault();
          botonRef.current?.focus();
        }}
        onEscapeKeyDown={(evento) => {
          evento.preventDefault();
          cerrarYEnfocarBoton();
        }}
      >
        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t.mesAnterior}
              onClick={() => irMes(-1)}
            >
              <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
            </Button>
            <p
              id={idTitulo}
              aria-live="polite"
              className={cn(tipografia.cuerpoFuerte, 'text-center text-tinta')}
            >
              {calendario.titulo}
            </p>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t.mesSiguiente}
              onClick={() => irMes(1)}
            >
              <ChevronRight aria-hidden="true" strokeWidth={1.75} />
            </Button>
          </div>

          <div role="grid" aria-labelledby={idTitulo} className="grid grid-cols-7 gap-1">
            {DIAS_SEMANA_CORTOS.map((nombre) => (
              <div
                key={nombre}
                role="columnheader"
                className={cn(
                  tipografia.textoChico,
                  'py-1 text-center font-medium text-texto-secundario',
                )}
              >
                {nombre}
              </div>
            ))}

            {Array.from({ length: calendario.huecosIniciales }, (_, indice) => (
              <div key={`hueco-${indice}`} aria-hidden="true" />
            ))}

            {calendario.dias.map((celda) => {
              const deshabilitado = minFecha !== undefined && celda.fecha < minFecha;
              const seleccionado = celda.fecha === value;
              const esHoy = celda.fecha === hoy;
              const citas = citasPorFecha?.[celda.fecha] ?? 0;
              const tabulable = celda.fecha === diaTabulable;

              return (
                <button
                  key={celda.fecha}
                  ref={(nodo) => {
                    if (nodo) diasRef.current.set(celda.fecha, nodo);
                    else diasRef.current.delete(celda.fecha);
                  }}
                  type="button"
                  disabled={deshabilitado}
                  tabIndex={tabulable ? 0 : -1}
                  aria-label={etiquetaAriaDia(celda.fecha, zonaHoraria, citas)}
                  aria-pressed={seleccionado}
                  aria-current={esHoy ? 'date' : undefined}
                  onClick={() => elegir(celda.fecha)}
                  onKeyDown={(evento) => alTeclearDia(evento, celda.fecha)}
                  className={cn(
                    'flex h-10 flex-col items-center justify-center rounded-chico text-sm tabular-nums transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    seleccionado
                      ? 'bg-primario font-semibold text-primario-texto'
                      : 'text-tinta hover:bg-borde/60',
                    esHoy && !seleccionado && 'border border-primario/60 font-semibold',
                    deshabilitado &&
                      'cursor-not-allowed text-texto-secundario/45 hover:bg-transparent',
                  )}
                >
                  <span>{celda.numero}</span>
                  {citas > 0 ? (
                    <span
                      aria-hidden="true"
                      data-tiene-citas="true"
                      className={cn(
                        'mt-0.5 size-1.5 rounded-full',
                        seleccionado ? 'bg-primario-texto' : 'bg-primario',
                      )}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {hayLeyendaCitas ? (
            <div className="flex items-center gap-2 border-t border-borde pt-2">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-primario" />
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.leyendaCitas}
              </span>
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}
