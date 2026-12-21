// Choque de un cierre con citas (HORARIO_OCUPADO, D-42; ADM-07, AGE-08, D-113): lista las citas
// enriquecidas con GET /citas/:id y ofrece cancelar solo las que aún no empezaron. Las citas ya
// iniciadas (iniciaEn <= ahora) no se pueden cancelar: en «Todo el día» empezando hoy propone
// iniciar tras la última cita en curso; con horas manuales pide elegir un inicio posterior.
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';

import { cancelarCita, claveDetalleCita, invalidarAgenda, obtenerCita } from '@/api/citas';
import { MAXIMO_MOTIVO_CANCELACION } from '@/api/contrato';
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
} from '@/componentes/ui/dialog';
import { Textarea } from '@/componentes/ui/textarea';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { textoError } from './cita-utilidades';
import {
  type CitaChoque,
  clasificarCitasChoque,
  fechaHoraCita,
  inicioTrasCitasIniciadas,
} from './cierres-utilidades';

const t = textos.cierres;

interface Fallida {
  id: string;
  mensaje: string;
}

export interface ConfirmacionChoque {
  canceladas: number;
  moverInicioDesde?: CitaChoque[];
}

interface Props {
  barberiaId: string;
  zona: string;
  citas: CitaChoque[];
  puedeMoverInicio: boolean;
  terminaEn: string;
  // El propietario confirmó continuar: reintenta el cierre (con nuevo inicio si aplica).
  alConfirmar: (opciones: ConfirmacionChoque) => Promise<void> | void;
  alCerrar: () => void;
}

export function DialogoChoque({
  barberiaId,
  zona,
  citas,
  puedeMoverInicio,
  terminaEn,
  alConfirmar,
  alCerrar,
}: Props) {
  const clienteConsultas = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [vacio, setVacio] = useState(false);
  const [hechas, setHechas] = useState<number | null>(null);
  const [moviendo, setMoviendo] = useState(false);
  const [resultado, setResultado] = useState<{ ok: number; fallidas: Fallida[] } | null>(null);
  const trabajando = hechas !== null || moviendo;
  // Un doble clic o un Enter mantenido no deben lanzar la acción dos veces.
  const enCurso = useRef(false);

  const { iniciadas, cancelables, inicioPropuesto } = useMemo(() => {
    const ahoraMs = DateTime.now().toMillis();
    const clasificadas = clasificarCitasChoque(citas, ahoraMs);
    const propuesto =
      puedeMoverInicio && clasificadas.iniciadas.length > 0
        ? inicioTrasCitasIniciadas(clasificadas.iniciadas, terminaEn, zona, ahoraMs)
        : null;
    return { ...clasificadas, inicioPropuesto: propuesto };
  }, [citas, puedeMoverInicio, terminaEn, zona]);

  const idsIniciadas = useMemo(() => new Set(iniciadas.map((cita) => cita.id)), [iniciadas]);

  const detalles = useQueries({
    queries: citas.map((cita) => ({
      queryKey: claveDetalleCita(cita.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => obtenerCita(cita.id, signal),
    })),
  });

  // Tras un fallo parcial solo quedan visibles las que no se pudieron cancelar.
  const visibles = resultado
    ? citas.filter((c) => resultado.fallidas.some((f) => f.id === c.id))
    : citas;

  const avisoIniciada =
    iniciadas.length === 1
      ? t.choqueIniciadaAviso(aFechaHoraLocal(iniciadas[0]!.iniciaEn, zona).hora)
      : iniciadas.length > 1
        ? t.choqueIniciadasAviso(iniciadas.length)
        : null;

  const detalleIniciada =
    iniciadas.length === 0
      ? null
      : puedeMoverInicio
        ? inicioPropuesto
          ? cancelables.length === 0
            ? t.choqueMoverSolo(inicioPropuesto.hora)
            : t.choqueMoverYCancelar(cancelables.length, inicioPropuesto.hora)
          : t.choqueSinTiempoHoy
        : t.choqueManualIniciada;

  async function confirmarSoloMover() {
    if (enCurso.current || iniciadas.length === 0) return;
    enCurso.current = true;
    setMoviendo(true);
    try {
      await alConfirmar({ canceladas: 0, moverInicioDesde: iniciadas });
    } finally {
      setMoviendo(false);
      enCurso.current = false;
    }
  }

  async function cancelarTodas() {
    if (enCurso.current) return;
    const limpio = motivo.trim();
    if (limpio === '') {
      setVacio(true);
      return;
    }
    enCurso.current = true;
    setConfirmando(false);
    setHechas(0);
    const fallidas: Fallida[] = [];
    let ok = 0;
    for (const cita of cancelables) {
      try {
        await cancelarCita(cita.id, { motivo: limpio });
        ok += 1;
      } catch (error) {
        fallidas.push({ id: cita.id, mensaje: textoError(error) });
      }
      setHechas(ok + fallidas.length);
    }
    await invalidarAgenda(clienteConsultas, barberiaId);
    setResultado({ ok, fallidas });
    setHechas(null);
    if (fallidas.length === 0) {
      await alConfirmar({
        canceladas: ok,
        ...(iniciadas.length > 0 ? { moverInicioDesde: iniciadas } : {}),
      });
      // Si el reintento vuelve a chocar, el diálogo muestra las citas nuevas con su acción.
      setResultado(null);
      setMotivo('');
    }
    enCurso.current = false;
  }

  return (
    <>
      <Dialog open onOpenChange={(abierto) => (!abierto && !trabajando ? alCerrar() : undefined)}>
        <DialogContent className="max-w-2xl" etiquetaCerrar={t.cerrar}>
          <DialogHeader>
            <DialogTitle>{t.choqueTitulo}</DialogTitle>
            <DialogDescription>{t.choqueDescripcion}</DialogDescription>
          </DialogHeader>

          {avisoIniciada && detalleIniciada && resultado === null ? (
            <div role="status" className="grid gap-1 rounded-chico border border-borde p-3">
              <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{avisoIniciada}</p>
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {detalleIniciada}
              </p>
            </div>
          ) : null}

          {resultado && resultado.fallidas.length > 0 ? (
            <div role="alert" className="grid gap-1">
              <p className={cn(tipografia.cuerpoFuerte, 'text-error')}>
                {t.resultado(resultado.ok, resultado.fallidas.length)}
              </p>
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.sinReintento}</p>
            </div>
          ) : null}
          {hechas !== null ? (
            <p role="status" className={cn(tipografia.cuerpo, 'text-tinta')}>
              {t.progreso(hechas, cancelables.length)}
            </p>
          ) : null}

          <ul className="divide-y divide-borde border-y border-borde">
            {visibles.map((cita) => {
              const detalle = detalles[citas.indexOf(cita)]?.data;
              const cliente =
                (detalle && 'cliente' in detalle ? detalle.cliente.nombre : null) ??
                t.clienteDesconocido;
              const fallo = resultado?.fallidas.find((f) => f.id === cita.id);
              const yaEmpezo = idsIniciadas.has(cita.id);
              return (
                <li
                  key={cita.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <div className="grid gap-0.5">
                    <span className={cn(tipografia.cuerpo, 'text-tinta')}>
                      {fechaHoraCita(cita.iniciaEn, zona)}
                    </span>
                    <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {cliente}
                      {detalle
                        ? ` · ${t.citaDe(detalle.servicio.nombre, detalle.barbero.nombreVisible)}`
                        : ''}
                    </span>
                    {yaEmpezo && !fallo ? (
                      <span className={cn(tipografia.textoChico, 'text-acento-texto')}>
                        {t.citaYaEmpezo}
                      </span>
                    ) : null}
                    {fallo ? (
                      <span className={cn(tipografia.textoChico, 'text-error')}>
                        {fallo.mensaje}
                      </span>
                    ) : null}
                  </div>
                  <Link
                    to={`/agenda/citas/${cita.id}`}
                    aria-label={t.verCitaDe(cliente)}
                    className={cn(
                      tipografia.cuerpoFuerte,
                      'text-tinta underline underline-offset-2',
                    )}
                  >
                    {t.verCita}
                  </Link>
                </li>
              );
            })}
          </ul>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={alCerrar} disabled={trabajando}>
              {t.volver}
            </Button>
            {resultado === null && iniciadas.length === 0 ? (
              <Button
                type="button"
                variant="destructive"
                disabled={trabajando}
                onClick={() => setConfirmando(true)}
              >
                {t.cancelarN(cancelables.length)}
              </Button>
            ) : null}
            {resultado === null &&
            iniciadas.length > 0 &&
            puedeMoverInicio &&
            inicioPropuesto &&
            cancelables.length === 0 ? (
              <Button type="button" disabled={trabajando} onClick={() => void confirmarSoloMover()}>
                {t.empezarDesde(inicioPropuesto.hora)}
              </Button>
            ) : null}
            {resultado === null &&
            iniciadas.length > 0 &&
            puedeMoverInicio &&
            inicioPropuesto &&
            cancelables.length > 0 ? (
              <Button
                type="button"
                variant="destructive"
                disabled={trabajando}
                onClick={() => setConfirmando(true)}
              >
                {t.cancelarYEmpezarDesde(cancelables.length, inicioPropuesto.hora)}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={confirmando}
        onOpenChange={(abierto) => {
          setConfirmando(abierto);
          if (!abierto) setVacio(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.cancelarTitulo(cancelables.length)}</AlertDialogTitle>
            <AlertDialogDescription>
              {inicioPropuesto
                ? t.cancelarYMoverDescripcion(inicioPropuesto.hora)
                : t.cancelarDescripcion}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="grid gap-1">
            <label htmlFor="motivo-cancelar-citas" className="cuerpo-fuerte text-tinta">
              {t.cancelarMotivo}
            </label>
            <Textarea
              id="motivo-cancelar-citas"
              value={motivo}
              maxLength={MAXIMO_MOTIVO_CANCELACION}
              aria-invalid={vacio}
              aria-describedby={vacio ? 'motivo-cancelar-citas-error' : undefined}
              onChange={(evento) => {
                setMotivo(evento.target.value);
                setVacio(false);
              }}
            />
            {vacio ? (
              <p id="motivo-cancelar-citas-error" role="alert" className="texto-chico text-error">
                {t.cancelarMotivoObligatorio}
              </p>
            ) : null}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.volver}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={trabajando}
              onClick={(evento) => {
                evento.preventDefault();
                void cancelarTodas();
              }}
            >
              {t.cancelarConfirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
