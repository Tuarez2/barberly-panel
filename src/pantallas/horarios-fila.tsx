// Una fila de la grilla semanal de Horarios (ADM-05, RN-05, D-31, D-44): Abierto, apertura y cierre,
// Pausa con su rango y Copiar a…. En la pestaña de un barbero muestra el horario de la barbería
// como referencia en gris y un aviso si el barbero se sale de él.
import { CircleAlert, Copy, TriangleAlert } from 'lucide-react';
import { useId, useState } from 'react';

import { SelectorHora } from '@/componentes/selector-hora';
import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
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

function CopiarA({
  origen,
  alCopiar,
}: {
  origen: DiaGrilla['diaSemana'];
  alCopiar: (destinos: number[]) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [elegidos, setElegidos] = useState<number[]>([]);
  const nombre = DIAS.find((dia) => dia.numero === origen)?.nombre ?? '';

  function alternar(numero: number) {
    setElegidos((actuales) =>
      actuales.includes(numero)
        ? actuales.filter((otro) => otro !== numero)
        : [...actuales, numero],
    );
  }

  return (
    <Popover
      open={abierto}
      onOpenChange={(valor) => {
        setAbierto(valor);
        if (valor) setElegidos([]);
      }}
    >
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={t.copiarDia(nombre)}>
          <Copy aria-hidden="true" strokeWidth={1.75} />
          {t.copiar}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid gap-3">
        <fieldset className="grid gap-1">
          <legend className={cn(tipografia.cuerpoFuerte, 'mb-1 text-tinta')}>
            {t.copiarTitulo}
          </legend>
          {DIAS.filter((dia) => dia.numero !== origen).map((dia) => (
            <label
              key={dia.numero}
              className={cn(tipografia.cuerpo, 'flex min-h-11 cursor-pointer items-center gap-3')}
            >
              <input
                type="checkbox"
                className="size-5 accent-primario"
                checked={elegidos.includes(dia.numero)}
                onChange={() => alternar(dia.numero)}
              />
              {dia.nombre}
            </label>
          ))}
        </fieldset>
        <Button
          type="button"
          disabled={elegidos.length === 0}
          onClick={() => {
            alCopiar(elegidos);
            setAbierto(false);
          }}
        >
          {t.copiarAplicar}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

interface Props {
  dia: DiaGrilla;
  errores: ErroresDia;
  alCambiar: CambioSemana;
  alCopiar: (origen: number, destinos: number[]) => void;
  // Solo en la pestaña de un barbero.
  referencia?: string;
  salida?: SalidaDia;
}

export function FilaDia({ dia, errores, alCambiar, alCopiar, referencia, salida }: Props) {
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
    <div role="group" aria-label={nombre} className="grid gap-2 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex w-44 shrink-0 items-center gap-3">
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
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {dia.abierto ? t.abierto : t.cerradoDia}
            </span>
          </label>
        </div>

        {dia.abierto ? (
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex items-center gap-1.5">
              <SelectorHora
                id={idApertura}
                aria-label={t.aperturaDe(nombre)}
                aria-invalid={errores.apertura !== undefined}
                aria-describedby={errores.apertura ? `${idApertura}-error` : undefined}
                value={dia.apertura}
                onChange={(hora) => alCambiar((s) => cambiarHora(s, n, 'apertura', hora))}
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
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                <div className="flex items-center gap-1.5">
                  <SelectorHora
                    id={idInicioPausa}
                    aria-label={t.inicioPausaDe(nombre)}
                    aria-invalid={errores.inicioPausa !== undefined}
                    aria-describedby={errores.inicioPausa ? `${idInicioPausa}-error` : undefined}
                    value={dia.pausa.inicio}
                    onChange={(hora) => alCambiar((s) => cambiarPausa(s, n, 'inicio', hora))}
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
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="ml-auto shrink-0">
          <CopiarA origen={n} alCopiar={(destinos) => alCopiar(n, destinos)} />
        </div>
      </div>

      {listaErrores.length > 0 || referencia !== undefined || salida ? (
        <div className="grid gap-1 lg:pl-[11.75rem]">
          {listaErrores.map((error) => (
            <ErrorCampo key={error.id} id={error.id} mensaje={error.mensaje} />
          ))}
          {referencia !== undefined ? (
            <p className={cn(tipografia.textoChico, 'cifra text-texto-secundario')}>{referencia}</p>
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
