// Sección "Sesiones abiertas" dentro de /perfil (E4D.BQ, D-154, T10.353).
// Muestra las sesiones vigentes del usuario: ícono de computadora o teléfono, nombre legible,
// "Este dispositivo", último uso en palabras, cierre individual con confirmación (sin contraseña)
// y "Cerrar en los demás dispositivos" con DialogoReautenticacion.
// Ajuste 6: si un token viejo no trae sid (ninguna esActual), no se ofrece cerrar ninguna sesión.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Monitor, Smartphone } from 'lucide-react';
import { useRef, useState } from 'react';

import { cerrarOtrasSesiones, cerrarSesionPorId, listarSesiones } from '@/api/autenticacion';
import type { SesionAbierta } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { DialogoReautenticacion } from '@/componentes/dialogo-reautenticacion';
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
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import type { MetodoAcceso } from '@/sesion/almacen-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { etiquetaDispositivo } from '@/utilidades/dispositivo';

const t = textos.editarPerfil.sesiones;
export const CLAVE_SESIONES_ABIERTAS = ['sesiones-abiertas'] as const;

function formatearUltimoUso(iso: string, ahoraMs = Date.now()): string {
  const fechaMs = Date.parse(iso);
  if (Number.isNaN(fechaMs)) return t.haceUnosMinutos;
  const diffMin = Math.max(0, Math.floor((ahoraMs - fechaMs) / 60_000));
  if (diffMin < 2) return t.haceUnosMinutos;
  if (diffMin < 60) return t.haceMinutos(diffMin);
  const diffHoras = Math.floor(diffMin / 60);
  if (diffHoras < 24) return t.haceHoras(diffHoras);
  const diffDias = Math.floor(diffHoras / 24);
  if (diffDias === 1) return t.ayer;
  return t.haceDias(diffDias);
}

interface Props {
  correo: string;
  metodoAcceso: MetodoAcceso | null;
}

export function SeccionSesionesAbiertas({ correo, metodoAcceso }: Props) {
  const cliente = useQueryClient();
  const [sesionPorCerrar, setSesionPorCerrar] = useState<SesionAbierta | null>(null);
  const [dialogoOtras, setDialogoOtras] = useState(false);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const cerrandoRef = useRef(false);

  const consulta = useQuery({
    queryKey: CLAVE_SESIONES_ABIERTAS,
    queryFn: ({ signal }) => listarSesiones(signal),
    retry: false,
  });

  const mutacionCerrarUna = useMutation({
    mutationFn: (sesionId: string) => cerrarSesionPorId(sesionId),
    onSuccess: async () => {
      setErrorAccion(null);
      setSesionPorCerrar(null);
      avisarExito(t.cerradaOk);
      await cliente.invalidateQueries({ queryKey: CLAVE_SESIONES_ABIERTAS });
    },
    onError: (error) => {
      setSesionPorCerrar(null);
      setErrorAccion(mensajeDeError(error));
    },
    onSettled: () => {
      cerrandoRef.current = false;
    },
  });

  const sesiones = consulta.data ?? [];
  const hayActual = sesiones.some((s) => s.esActual);
  const otrasSesiones = sesiones.filter((s) => !s.esActual);

  return (
    <Card className="min-w-0">
      <CardContent className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
        <div className="grid gap-1">
          <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.titulo}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.subtitulo}</p>
        </div>

        {errorAccion ? <AvisoError mensaje={errorAccion} /> : null}

        {consulta.isPending ? (
          <div role="status" aria-label={t.cargando} className="grid gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : consulta.isError ? (
          <div className="grid gap-3">
            <AvisoError mensaje={`${t.errorCarga} ${mensajeDeError(consulta.error)}`} />
            <div>
              <Button type="button" variant="outline" onClick={() => void consulta.refetch()}>
                {t.reintentar}
              </Button>
            </div>
          </div>
        ) : (
          <>
            {!hayActual && sesiones.length > 0 ? (
              <p
                role="status"
                className={cn(
                  tipografia.textoChico,
                  'rounded-chico border border-borde bg-fondo px-3.5 py-2.5 text-texto-secundario',
                )}
              >
                {t.sinIdentificarActual}
              </p>
            ) : null}

            <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5">
              {sesiones.map((sesion) => {
                const nombre = etiquetaDispositivo(sesion.dispositivo, sesion.cliente);
                const Icono = sesion.cliente === 'APP' ? Smartphone : Monitor;
                const cerrandoEsta =
                  mutacionCerrarUna.isPending && mutacionCerrarUna.variables === sesion.sesionId;

                return (
                  <li
                    key={sesion.sesionId}
                    className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-chico border border-borde bg-fondo px-3.5 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-total border border-borde bg-superficie text-texto-secundario">
                        <Icono aria-hidden="true" strokeWidth={1.75} className="size-4" />
                      </span>
                      <div className="grid min-w-0 gap-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={cn(tipografia.cuerpoFuerte, 'break-words text-tinta')}>
                            {nombre}
                          </span>
                          {sesion.esActual ? (
                            <span
                              className={cn(
                                tipografia.etiqueta,
                                'rounded-total border border-borde-secundario bg-superficie px-2 py-0.5 text-tinta',
                              )}
                            >
                              {t.esteDispositivo}
                            </span>
                          ) : null}
                        </div>
                        <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                          {t.ultimoUso(formatearUltimoUso(sesion.ultimoUsoEn))}
                        </span>
                      </div>
                    </div>

                    {hayActual && !sesion.esActual ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={mutacionCerrarUna.isPending}
                        aria-busy={cerrandoEsta}
                        onClick={() => {
                          setErrorAccion(null);
                          setSesionPorCerrar(sesion);
                        }}
                      >
                        {cerrandoEsta ? t.cerrando : t.cerrarBoton}
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {hayActual && otrasSesiones.length === 0 ? (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.unaSola}</p>
            ) : null}

            {hayActual && otrasSesiones.length > 0 ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full py-2.5 whitespace-normal text-center sm:w-auto"
                  onClick={() => {
                    setErrorAccion(null);
                    setDialogoOtras(true);
                  }}
                >
                  {t.cerrarOtrasBoton}
                </Button>
              </div>
            ) : null}
          </>
        )}

        <AlertDialog
          open={sesionPorCerrar !== null}
          onOpenChange={(abierto) => {
            if (!abierto && !mutacionCerrarUna.isPending) setSesionPorCerrar(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.confirmarTitulo}</AlertDialogTitle>
              <AlertDialogDescription>
                {sesionPorCerrar
                  ? sesionPorCerrar.cliente === 'APP'
                    ? t.confirmarDescripcionApp(
                        etiquetaDispositivo(sesionPorCerrar.dispositivo, sesionPorCerrar.cliente),
                      )
                    : t.confirmarDescripcion(
                        etiquetaDispositivo(sesionPorCerrar.dispositivo, sesionPorCerrar.cliente),
                      )
                  : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={mutacionCerrarUna.isPending}>
                {t.cancelar}
              </AlertDialogCancel>
              <AlertDialogAction
                disabled={mutacionCerrarUna.isPending}
                onClick={(evento) => {
                  evento.preventDefault();
                  if (!sesionPorCerrar || cerrandoRef.current || mutacionCerrarUna.isPending) {
                    return;
                  }
                  cerrandoRef.current = true;
                  mutacionCerrarUna.mutate(sesionPorCerrar.sesionId);
                }}
              >
                {mutacionCerrarUna.isPending ? t.cerrando : t.confirmarBoton}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <DialogoReautenticacion
          abierto={dialogoOtras}
          alCambiarAbierto={setDialogoOtras}
          titulo={t.dialogoOtrasTitulo}
          descripcion={t.dialogoOtrasDescripcion}
          correo={correo}
          metodoAcceso={metodoAcceso}
          varianteBoton="default"
          etiquetaBotonCorreo={t.dialogoOtrasBotonCorreo}
          etiquetaBotonGoogle={t.dialogoOtrasBotonGoogle}
          etiquetaCargando={t.dialogoOtrasCargando}
          alConfirmar={async (sesionFirebase) => {
            await cerrarOtrasSesiones(sesionFirebase.idToken);
            avisarExito(t.cerrarOtrasOk);
            void cliente.invalidateQueries({ queryKey: CLAVE_SESIONES_ABIERTAS });
          }}
        />
      </CardContent>
    </Card>
  );
}
