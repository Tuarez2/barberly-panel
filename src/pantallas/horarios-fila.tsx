// Una fila de la grilla semanal de Horarios (ADM-05, RN-05, D-31, D-44, E4B.P T8.64): interruptor
// en tinta, apertura y cierre y Pausa con su rango (sin "Abierto" repetido ni "Copiar a…" por fila).
// En la pestaña de un barbero muestra el horario de la barbería como referencia y avisos si se sale.
import { CircleAlert, TriangleAlert } from 'lucide-react';
import { useId } from 'react';

import { SelectorHora } from '@/componentes/selector-hora';
import { Switch } from '@/componentes/ui/switch';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { DIAS } from './gestion-horario-esquema';
import type { DiaGrilla, ErroresDia, SalidaDia, SemanaGrilla } from './horarios-grilla';
import {
  abrirOCerrarDia,
  cambiarHora,
  cambiarPausa,
  ponerPausa,
  quitarPausa,
} from './horarios-grilla';

const t = textos.horarios;

export type CambioSemana = (cambio: (semana: SemanaGrilla) => SemanaGrilla) => void;

function ErrorCampo({ id, mensaje }: { id: string; mensaje: string }) {
  return (
    <p id={id} className={cn(tipografia.textoChico, 'flex items-center gap-1 text-error')}>
      <CircleAlert aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
      {mensaje}
    </p>
  );
}

interface Props {
  dia: DiaGrilla;
  errores: ErroresDia;
  alCambiar: CambioSemana;
  // Solo en la pestaña de un barbero.
  referencia?: string;
  salida?: SalidaDia;
}

export function FilaDia({ dia, errores, alCambiar, referencia, salida }: Props) {
  const idAbierto = useId();
  const idPausa = useId();
  const idApertura = useId();
  const idCierre = useId();
  const idInicioPausa = useId();
  const idFinPausa = useId();
  const nombre = DIAS.find((otro) => otro.numero === dia.diaSemana)?.nombre ?? '';
  const n = dia.diaSemana;

  const listaErrores = [
    errores.apertura ? { id: `${idApertura}-error`, mensaje: errores.apertura } : null,
    errores.cierre ? { id: `${idCierre}-error`, mensaje: errores.cierre } : null,
    errores.inicioPausa ? { id: `${idInicioPausa}-error`, mensaje: errores.inicioPausa } : null,
    errores.finPausa ? { id: `${idFinPausa}-error`, mensaje: errores.finPausa } : null,
  ].filter((item): item is { id: string; mensaje: string } => item !== null);

  return (
    <div role="group" aria-label={nombre} className="grid min-w-0 gap-2 py-3">
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
        <div className="flex w-full min-w-0 items-center gap-3 sm:w-44 sm:shrink-0">
          <Switch
            id={idAbierto}
            aria-label={t.abiertoDe(nombre)}
            checked={dia.abierto}
            onCheckedChange={(valor) => alCambiar((semana) => abrirOCerrarDia(semana, n, valor))}
          />
          <label
            htmlFor={idAbierto}
            className="flex min-w-0 flex-1 cursor-pointer items-baseline gap-2"
          >
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{nombre}</span>
            {dia.abierto ? null : (
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.cerradoDia}
              </span>
            )}
          </label>
        </div>

        {dia.abierto ? (
          <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3">
            <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:flex sm:w-auto">
              <SelectorHora
                id={idApertura}
                aria-label={t.aperturaDe(nombre)}
                aria-invalid={errores.apertura !== undefined}
                aria-describedby={errores.apertura ? `${idApertura}-error` : undefined}
                value={dia.apertura}
                onChange={(hora) => alCambiar((s) => cambiarHora(s, n, 'apertura', hora))}
                className="w-full sm:w-28"
              />
              <span aria-hidden="true" className="text-texto-secundario">
                –
              </span>
              <SelectorHora
                id={idCierre}
                aria-label={t.cierreDe(nombre)}
                aria-invalid={errores.cierre !== undefined}
                aria-describedby={errores.cierre ? `${idCierre}-error` : undefined}
                value={dia.cierre}
                onChange={(hora) => alCambiar((s) => cambiarHora(s, n, 'cierre', hora))}
                className="w-full sm:w-28"
              />
            </div>

            <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex min-h-11 items-center gap-2">
                <Switch
                  id={idPausa}
                  aria-label={t.pausaDe(nombre)}
                  checked={dia.pausa !== null}
                  onCheckedChange={(valor) =>
                    alCambiar((s) => (valor ? ponerPausa(s, n) : quitarPausa(s, n)))
                  }
                />
                <label
                  htmlFor={idPausa}
                  className={cn(tipografia.textoChico, 'cursor-pointer text-texto-secundario')}
                >
                  {t.pausaLabel}
                </label>
              </div>
              {dia.pausa ? (
                <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:flex sm:w-auto">
                  <SelectorHora
                    id={idInicioPausa}
                    aria-label={t.inicioPausaDe(nombre)}
                    aria-invalid={errores.inicioPausa !== undefined}
                    aria-describedby={errores.inicioPausa ? `${idInicioPausa}-error` : undefined}
                    value={dia.pausa.inicio}
                    onChange={(hora) => alCambiar((s) => cambiarPausa(s, n, 'inicio', hora))}
                    className="w-full sm:w-28"
                  />
                  <span aria-hidden="true" className="text-texto-secundario">
                    –
                  </span>
                  <SelectorHora
                    id={idFinPausa}
                    aria-label={t.finPausaDe(nombre)}
                    aria-invalid={errores.finPausa !== undefined}
                    aria-describedby={errores.finPausa ? `${idFinPausa}-error` : undefined}
                    value={dia.pausa.fin}
                    onChange={(hora) => alCambiar((s) => cambiarPausa(s, n, 'fin', hora))}
                    className="w-full sm:w-28"
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {listaErrores.length > 0 || referencia !== undefined || salida ? (
        <div className="grid gap-1 lg:pl-[11.75rem]">
          {listaErrores.map((error) => (
            <ErrorCampo key={error.id} id={error.id} mensaje={error.mensaje} />
          ))}
          {referencia !== undefined ? (
            <p className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
              {referencia}
            </p>
          ) : null}
          {salida ? (
            <p className={cn(tipografia.textoChico, 'flex items-center gap-1 text-aviso')}>
              <TriangleAlert aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
              {salida.mensaje}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
