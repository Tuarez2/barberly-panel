// Editor de la grilla semanal de una pestaña de Horarios (ADM-05, RN-05, D-31, D-44, E4B.P T8.64):
// Feriados y Copiar horario… en una sola fila con estado "Guardado", barra fija de cambios y
// guardado con simulación.
import { CalendarOff, Check, Copy } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';

import { AvisoError } from '@/componentes/aviso-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/componentes/ui/alert-dialog';
import { Button } from '@/componentes/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/componentes/ui/dialog';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { DIAS } from './gestion-horario-esquema';
import { ListaCitasAfectadas } from './horarios-citas';
import { type CambioSemana, FilaDia } from './horarios-fila';
import {
  copiarDia,
  type DiaGrilla,
  filasDesdeSemana,
  hayCambios,
  hayErrores,
  salidasDeBarberia,
  type SemanaGrilla,
  validarSemana,
} from './horarios-grilla';
import { DialogoCitasAfectadas, useGuardadoGrilla } from './horarios-guardado';

const t = textos.horarios;
const LUNES_A_VIERNES = [1, 2, 3, 4, 5];

function resumenGrilla(dia: DiaGrilla | undefined): string {
  if (!dia?.abierto) return t.cerrado;
  const rango = t.rango(dia.apertura, dia.cierre);
  return dia.pausa ? `${rango} · ${t.pausa(dia.pausa.inicio, dia.pausa.fin)}` : rango;
}

function DialogoCopiarHorario({
  alAplicar,
}: {
  alAplicar: (origen: number, destinos: number[]) => void;
}) {
  const idOrigen = useId();
  const [abierto, setAbierto] = useState(false);
  const [origen, setOrigen] = useState(1);
  const [destinos, setDestinos] = useState<number[]>([]);

  function abrirOCerrar(valor: boolean) {
    setAbierto(valor);
    if (valor) {
      setOrigen(1);
      setDestinos([]);
    }
  }

  function cambiarOrigen(nuevo: number) {
    setOrigen(nuevo);
    setDestinos((actuales) => actuales.filter((dia) => dia !== nuevo));
  }

  function alternarDestino(dia: number) {
    setDestinos((actuales) =>
      actuales.includes(dia) ? actuales.filter((otro) => otro !== dia) : [...actuales, dia],
    );
  }

  return (
    <Dialog open={abierto} onOpenChange={abrirOCerrar}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Copy aria-hidden="true" strokeWidth={1.75} />
          {t.copiarHorario}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.copiarHorarioTitulo}</DialogTitle>
          <DialogDescription>{t.copiarHorarioDescripcion}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1">
            <label htmlFor={idOrigen} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {t.diaOrigen}
            </label>
            <select
              id={idOrigen}
              value={String(origen)}
              onChange={(evento) => cambiarOrigen(Number(evento.target.value))}
              className="cuerpo h-11 rounded-chico border border-borde bg-superficie px-3 text-tinta outline-none focus-visible:border-primario focus-visible:ring-3 focus-visible:ring-ring/30"
            >
              {DIAS.map((dia) => (
                <option key={dia.numero} value={dia.numero}>
                  {dia.nombre}
                </option>
              ))}
            </select>
          </div>

          <fieldset className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.diasDestino}</legend>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDestinos(LUNES_A_VIERNES.filter((dia) => dia !== origen))}
              >
                {t.atajoLunesViernes}
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {DIAS.filter((dia) => dia.numero !== origen).map((dia) => (
                <label
                  key={dia.numero}
                  className={cn(
                    tipografia.cuerpo,
                    'flex min-h-11 cursor-pointer items-center gap-3',
                  )}
                >
                  <input
                    type="checkbox"
                    className="size-5 accent-primario"
                    checked={destinos.includes(dia.numero)}
                    onChange={() => alternarDestino(dia.numero)}
                  />
                  {dia.nombre}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setAbierto(false)}>
            {t.cancelarCopia}
          </Button>
          <Button
            type="button"
            disabled={destinos.length === 0}
            onClick={() => {
              alAplicar(origen, destinos);
              setAbierto(false);
            }}
          >
            {t.aplicarCopia}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface Props {
  inicial: SemanaGrilla;
  // Horario de la barbería: solo en la pestaña de un barbero (referencia y avisos, RN-05).
  referencia?: SemanaGrilla;
  barberoId?: string;
  accionCierres?: ReactNode;
}

export function EditorHorario({ inicial, referencia, barberoId, accionCierres }: Props) {
  const [base, setBase] = useState(inicial);
  const [semana, setSemana] = useState(inicial);
  const sinHorarioBase = barberoId !== undefined && filasDesdeSemana(base).length === 0;
  const [iniciado, setIniciado] = useState(false);
  const [confirmarHorarioLocal, setConfirmarHorarioLocal] = useState(false);
  const puedeCopiarLocal =
    referencia && filasDesdeSemana(referencia).length > 0 && hayCambios(referencia, semana);

  const aplicarHorarioLocal = () => {
    if (referencia) setSemana(copiarSemana(referencia));
    setIniciado(true);
  };

  const errores = validarSemana(semana);
  const salidas = referencia ? salidasDeBarberia(semana, referencia) : [];
  const cambios = hayCambios(base, semana);
  const guardado = useGuardadoGrilla(barberoId, () => {
    setBase(semana);
    setIniciado(true);
  });

  const cambiar: CambioSemana = (cambio) => setSemana(cambio);
  const copiar = (desde: number, destinos: number[]) =>
    setSemana((actual) => copiarDia(actual, desde, destinos));

  if (sinHorarioBase && !iniciado) {
    return (
      <div className="grid gap-3">
        {accionCierres ? (
          <div className="flex flex-wrap items-center gap-3">{accionCierres}</div>
        ) : null}
        <EstadoVacio
          icono={CalendarOff}
          texto={t.sinHorarioBarbero}
          textoAccion={puedeCopiarLocal ? t.copiarDeBarberia : undefined}
          alAccion={puedeCopiarLocal ? aplicarHorarioLocal : undefined}
          varianteAccion="outline"
        />
        <Button
          type="button"
          variant="outline"
          className="justify-self-center"
          onClick={() => setIniciado(true)}
        >
          {t.empezarEnBlanco}
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {referencia && filasDesdeSemana(referencia).length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.barberiaSinHorario}</p>
      ) : null}
      {!referencia && filasDesdeSemana(base).length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinHorarioBarberia}</p>
      ) : null}
      {guardado.error ? <AvisoError mensaje={guardado.error} /> : null}
      {guardado.informativas.length > 0 ? (
        <section
          aria-label={t.afectadas}
          className="grid gap-2 rounded-tarjeta border border-aviso bg-superficie px-5 py-4"
        >
          <h2 className={cn(tipografia.cuerpoFuerte, 'text-aviso')}>{t.afectadas}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {t.afectadasGuardadas}
          </p>
          <ListaCitasAfectadas citas={guardado.informativas} />
        </section>
      ) : null}

      <div
        data-testid="barra-acciones-horarios"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-3">
          {accionCierres}
          <DialogoCopiarHorario alAplicar={copiar} />
          {puedeCopiarLocal ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (filasDesdeSemana(base).length > 0 || filasDesdeSemana(semana).length > 0) {
                  setConfirmarHorarioLocal(true);
                } else {
                  aplicarHorarioLocal();
                }
              }}
            >
              {t.copiarDeBarberia}
            </Button>
          ) : null}
          <AlertDialog open={confirmarHorarioLocal} onOpenChange={setConfirmarHorarioLocal}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t.reemplazarHorarioTitulo}</AlertDialogTitle>
                <AlertDialogDescription>{t.reemplazarHorarioTexto}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t.cancelarCopia}</AlertDialogCancel>
                <AlertDialogAction onClick={aplicarHorarioLocal}>
                  {t.reemplazarHorarioAccion}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
        {!cambios ? (
          <span
            role="status"
            data-testid="estado-guardado-horarios"
            className={cn(
              tipografia.textoChico,
              'inline-flex items-center gap-1.5 text-texto-secundario',
            )}
          >
            <Check aria-hidden="true" strokeWidth={2} className="size-4 text-exito" />
            {t.estadoGuardado}
          </span>
        ) : null}
      </div>

      <ul aria-label={t.semana} className="divide-y divide-borde border-y border-borde">
        {semana.map((dia) => (
          <li key={dia.diaSemana}>
            <FilaDia
              dia={dia}
              errores={errores[dia.diaSemana] ?? {}}
              alCambiar={cambiar}
              referencia={
                referencia
                  ? t.referencia(
                      resumenGrilla(referencia.find((otro) => otro.diaSemana === dia.diaSemana)),
                    )
                  : undefined
              }
              salida={salidas.find((salida) => salida.diaSemana === dia.diaSemana)}
            />
          </li>
        ))}
      </ul>

      <GuardadoFormulario
        hayCambios={cambios}
        guardando={guardado.ocupado}
        guardarDeshabilitado={hayErrores(semana)}
        alDescartar={() => {
          setSemana(base);
          setIniciado(false);
        }}
        alGuardar={() => void guardado.guardar(filasDesdeSemana(semana))}
      />
      <DialogoCitasAfectadas
        citas={guardado.pendiente?.citas ?? null}
        guardando={guardado.ocupado}
        alConfirmar={() => void guardado.confirmar()}
        alVolver={guardado.cancelar}
      />
    </div>
  );
}

function copiarSemana(semana: SemanaGrilla): SemanaGrilla {
  return semana.map((dia) => ({ ...dia, pausa: dia.pausa ? { ...dia.pausa } : null }));
}
