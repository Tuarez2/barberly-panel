// Tarjeta "Visible para clientes" en /barberia (O4, E4D.H, T10.38, D-83, RN-PAU-A, RN-PAU-B).
// Interruptor con confirmación: al pausar permite fecha de regreso opcional (convertida a
// medianoche local en ISO UTC, como los cierres) y consulta cuántas citas activas hay hasta esa
// fecha (o en los próximos 30 días) aclarando que no se cancelan.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarOff, Eye, EyeOff } from 'lucide-react';
import { DateTime } from 'luxon';
import { useMemo, useState } from 'react';

import { actualizarVisibilidadBarberia, claveBarberia } from '@/api/barberias';
import { listarCitas } from '@/api/citas';
import type { DetalleBarberia } from '@/api/contrato';
import { invalidarPanel } from '@/api/panel';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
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
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Input } from '@/componentes/ui/input';
import { Label } from '@/componentes/ui/label';
import { Switch } from '@/componentes/ui/switch';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal, aIniciaEnUtc, hoyEnBarberia } from '@/utilidades/zona-horaria';

const tv = textos.datosBarberia.visibilidad;
const DIAS_POR_DEFECTO = 30;
const MESES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

export function formatearFechaRegreso(fechaLocal: string, zona: string): string {
  const dt = DateTime.fromISO(fechaLocal, { zone: zona });
  if (!dt.isValid) return fechaLocal;
  return `${dt.day} ${MESES[dt.month - 1] ?? ''} ${dt.year}`;
}

export function formatearInstanteRegreso(isoUtc: string, zona: string): string {
  return formatearFechaRegreso(aFechaHoraLocal(isoUtc, zona).fecha, zona);
}

function sumarDias(fechaLocal: string, dias: number): string {
  return DateTime.fromISO(fechaLocal, { zone: 'UTC' }).plus({ days: dias }).toFormat('yyyy-MM-dd');
}

export function TarjetaVisibilidadBarberia({ barberia }: { barberia: DetalleBarberia }) {
  const clienteConsultas = useQueryClient();
  const [dialogo, setDialogo] = useState<'pausar' | 'reactivar' | null>(null);
  const [fechaRegreso, setFechaRegreso] = useState('');
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);

  const hoy = useMemo(() => hoyEnBarberia(barberia.zonaHoraria), [barberia.zonaHoraria]);
  const manana = useMemo(() => sumarDias(hoy, 1), [hoy]);
  const fechaValida = fechaRegreso !== '' && fechaRegreso >= manana;
  const hastaConsulta = fechaValida ? fechaRegreso : sumarDias(hoy, DIAS_POR_DEFECTO);

  const conteoCitas = useQuery({
    queryKey: ['barberias', barberia.id, 'citas-pausa', hoy, hastaConsulta] as const,
    queryFn: ({ signal }) =>
      listarCitas(
        barberia.id,
        {
          desde: hoy,
          hasta: hastaConsulta,
          estado: ['PENDIENTE', 'CONFIRMADA'],
          limite: 1,
        },
        signal,
      ),
    enabled: dialogo === 'pausar',
  });

  const mutacion = useMutation({
    mutationFn: (entrada: { visibleParaClientes: boolean; fechaRegresoEn?: string | null }) =>
      actualizarVisibilidadBarberia(barberia.id, entrada),
    onSuccess: (datos) => {
      clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberia.id), (actual) =>
        actual
          ? {
              ...actual,
              visibleParaClientes: datos.visibleParaClientes,
              fechaRegresoEn: datos.fechaRegresoEn,
            }
          : actual,
      );
      void invalidarPanel(clienteConsultas, barberia.id);
      setDialogo(null);
      setErrorDialogo(null);
      avisarExito(datos.visibleParaClientes ? tv.reactivadaOk : tv.pausadaOk);
    },
    onError: (falla) => setErrorDialogo(mensajeDeError(falla)),
  });

  function alCambiarInterruptor(nuevoValor: boolean) {
    setErrorDialogo(null);
    if (!nuevoValor) {
      setFechaRegreso('');
      setDialogo('pausar');
    } else {
      setDialogo('reactivar');
    }
  }

  function confirmarPausa() {
    if (fechaRegreso !== '' && fechaRegreso < manana) {
      setErrorDialogo(tv.errorFechaPasada);
      return;
    }
    setErrorDialogo(null);
    mutacion.mutate({
      visibleParaClientes: false,
      fechaRegresoEn:
        fechaRegreso !== '' ? aIniciaEnUtc(fechaRegreso, '00:00', barberia.zonaHoraria) : null,
    });
  }

  function confirmarReactivar() {
    setErrorDialogo(null);
    mutacion.mutate({ visibleParaClientes: true });
  }

  const hastaEtiqueta = fechaValida
    ? tv.hastaFecha(formatearFechaRegreso(fechaRegreso, barberia.zonaHoraria))
    : tv.proximos30Dias;
  const totalCitasActivas = conteoCitas.data?.meta.total;

  return (
    <>
      <Card data-testid="tarjeta-visibilidad">
        <CardContent className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {barberia.visibleParaClientes ? (
              <Eye
                aria-hidden="true"
                strokeWidth={1.75}
                className="mt-0.5 size-5 shrink-0 text-exito"
              />
            ) : (
              <EyeOff
                aria-hidden="true"
                strokeWidth={1.75}
                className="mt-0.5 size-5 shrink-0 text-acento-texto"
              />
            )}
            <div className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Label
                  htmlFor="interruptor-visibilidad"
                  className={cn(tipografia.subtitulo, 'text-tinta')}
                >
                  {tv.titulo}
                </Label>
                <Badge variant={barberia.visibleParaClientes ? 'exito' : 'aviso'}>
                  {barberia.visibleParaClientes ? tv.estadoVisible : tv.estadoPausada}
                </Badge>
              </div>
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {barberia.visibleParaClientes ? tv.descripcionActiva : tv.descripcionPausada}
              </p>
              {!barberia.visibleParaClientes ? (
                <p className={cn(tipografia.textoChico, 'text-tinta')}>
                  {barberia.fechaRegresoEn
                    ? tv.regresaEl(
                        formatearInstanteRegreso(barberia.fechaRegresoEn, barberia.zonaHoraria),
                      )
                    : tv.sinFechaRegreso}
                </p>
              ) : null}
            </div>
          </div>

          <Switch
            id="interruptor-visibilidad"
            checked={barberia.visibleParaClientes}
            onCheckedChange={alCambiarInterruptor}
            disabled={mutacion.isPending}
            aria-label={tv.titulo}
          />
        </CardContent>
      </Card>

      <AlertDialog
        open={dialogo === 'pausar'}
        onOpenChange={(abierto) => {
          if (!abierto && !mutacion.isPending) {
            setDialogo(null);
            setErrorDialogo(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tv.dialogoPausarTitulo}</AlertDialogTitle>
            <AlertDialogDescription>{tv.dialogoPausarDescripcion}</AlertDialogDescription>
          </AlertDialogHeader>

          <div className="grid gap-3">
            {errorDialogo ? <AvisoError mensaje={errorDialogo} /> : null}

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="fecha-regreso">{tv.fechaRegresoEtiqueta}</Label>
                {fechaRegreso !== '' ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFechaRegreso('');
                      setErrorDialogo(null);
                    }}
                  >
                    {tv.quitarFecha}
                  </Button>
                ) : null}
              </div>
              <Input
                id="fecha-regreso"
                type="date"
                min={manana}
                value={fechaRegreso}
                onChange={(evento) => {
                  setFechaRegreso(evento.target.value);
                  setErrorDialogo(null);
                }}
              />
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {tv.fechaRegresoAyuda}
              </p>
            </div>

            <div
              role="status"
              data-testid="conteo-citas-pausa"
              className="flex items-start gap-2.5 rounded-chico border border-borde bg-fondo px-3 py-2.5"
            >
              <CalendarOff
                aria-hidden="true"
                strokeWidth={1.75}
                className="mt-0.5 size-4 shrink-0 text-acento-texto"
              />
              <p className={cn(tipografia.textoChico, 'text-tinta')}>
                {conteoCitas.isPending || totalCitasActivas === undefined
                  ? tv.contandoCitas
                  : totalCitasActivas === 0
                    ? tv.sinCitasPeriodo(hastaEtiqueta)
                    : tv.conCitasPeriodo(totalCitasActivas, hastaEtiqueta)}
              </p>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutacion.isPending}>{tv.cancelar}</AlertDialogCancel>
            <AlertDialogAction
              disabled={mutacion.isPending}
              onClick={(evento) => {
                evento.preventDefault();
                confirmarPausa();
              }}
            >
              {mutacion.isPending ? tv.pausando : tv.confirmarPausar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={dialogo === 'reactivar'}
        onOpenChange={(abierto) => {
          if (!abierto && !mutacion.isPending) {
            setDialogo(null);
            setErrorDialogo(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{tv.dialogoReactivarTitulo}</AlertDialogTitle>
            <AlertDialogDescription>{tv.dialogoReactivarDescripcion}</AlertDialogDescription>
          </AlertDialogHeader>
          {errorDialogo ? <AvisoError mensaje={errorDialogo} /> : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={mutacion.isPending}>{tv.cancelar}</AlertDialogCancel>
            <AlertDialogAction
              disabled={mutacion.isPending}
              onClick={(evento) => {
                evento.preventDefault();
                confirmarReactivar();
              }}
            >
              {mutacion.isPending ? tv.reactivando : tv.confirmarReactivar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
