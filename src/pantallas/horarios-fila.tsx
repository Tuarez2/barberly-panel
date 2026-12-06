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

interface CampoHoraProps {
  visible: string;
  etiqueta: string;
  valor: string;
  error?: string;
  alCambiar: (hora: string) => void;
}

function CampoHora({ visible, etiqueta, valor, error, alCambiar }: CampoHoraProps) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className={cn(tipografia.textoChico, 'text-texto-secundario')}>
        {visible}
      </label>
      <SelectorHora
        id={id}
        aria-label={etiqueta}
        aria-invalid={error !== undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        value={valor}
        onChange={alCambiar}
      />
      {error ? <ErrorCampo id={`${id}-error`} mensaje={error} /> : null}
    </div>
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
  const nombre = DIAS.find((otro) => otro.numero === dia.diaSemana)?.nombre ?? '';
  const n = dia.diaSemana;

  return (
    <div
      role="group"
      aria-label={nombre}
      className="grid gap-3 py-4 lg:grid-cols-[11rem_1fr_auto] lg:items-start"
    >
      <div className="grid gap-2">
        <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{nombre}</span>
        <div className="flex items-center gap-3">
          <Switch
            id={idAbierto}
            aria-label={t.abiertoDe(nombre)}
            checked={dia.abierto}
            onCheckedChange={(valor) => alCambiar((semana) => abrirOCerrarDia(semana, n, valor))}
          />
          <label htmlFor={idAbierto} className={cn(tipografia.cuerpo, 'cursor-pointer')}>
            {dia.abierto ? t.abierto : t.cerradoDia}
          </label>
        </div>
      </div>

      <div className="grid gap-3">
        {dia.abierto ? (
          <>
            <div className="flex flex-wrap items-start gap-4">
              <CampoHora
                visible="Apertura"
                etiqueta={t.aperturaDe(nombre)}
                valor={dia.apertura}
                error={errores.apertura}
                alCambiar={(hora) => alCambiar((s) => cambiarHora(s, n, 'apertura', hora))}
              />
              <CampoHora
                visible="Cierre"
                etiqueta={t.cierreDe(nombre)}
                valor={dia.cierre}
                error={errores.cierre}
                alCambiar={(hora) => alCambiar((s) => cambiarHora(s, n, 'cierre', hora))}
              />
              <div className="flex min-h-11 items-center gap-3 self-start pt-6">
                <Switch
                  id={idPausa}
                  aria-label={t.pausaDe(nombre)}
                  checked={dia.pausa !== null}
                  onCheckedChange={(valor) =>
                    alCambiar((s) => (valor ? ponerPausa(s, n) : quitarPausa(s, n)))
                  }
                />
                <label htmlFor={idPausa} className={cn(tipografia.cuerpo, 'cursor-pointer')}>
                  {t.pausaLabel}
                </label>
              </div>
              {dia.pausa ? (
                <>
                  <CampoHora
                    visible="Inicio"
                    etiqueta={t.inicioPausaDe(nombre)}
                    valor={dia.pausa.inicio}
                    error={errores.inicioPausa}
                    alCambiar={(hora) => alCambiar((s) => cambiarPausa(s, n, 'inicio', hora))}
                  />
                  <CampoHora
                    visible="Fin"
                    etiqueta={t.finPausaDe(nombre)}
                    valor={dia.pausa.fin}
                    error={errores.finPausa}
                    alCambiar={(hora) => alCambiar((s) => cambiarPausa(s, n, 'fin', hora))}
                  />
                </>
              ) : null}
            </div>
          </>
        ) : null}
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

      <CopiarA origen={n} alCopiar={(destinos) => alCopiar(n, destinos)} />
    </div>
  );
}
