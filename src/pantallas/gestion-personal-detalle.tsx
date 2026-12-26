// /equipo/:membresiaId (ADM-03, ADM-04, ADM-12, RN-23, RN-25, D-06, D-08, D-31, D-44,
// nodo 18:1315): detalle de una persona del personal. Para barberos con perfil permite editar foto,
// nombre visible, permiso de horario, servicios que ofrece y su horario propio por dia (Hueco 9 de
// pantallas.md). Muestra el conteo `citasFuturas` y los conflictos de BARBERO_CON_CITAS (sin la
// pantalla de citas futuras, que depende de T4.5).
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ImageOff, ImageUp, Trash2, UserPlus } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useParams } from 'react-router';
import { z } from 'zod';

import { portadaValida } from '@/api/barberias';
import { invalidarAgendaYDisponibilidad } from '@/api/citas';
import { ErrorApi, urlArchivo } from '@/api/cliente';
import {
  type ElementoPersonal,
  type EntradaEdicionPersonal,
  esquemaNombreVisible,
  type HorarioAtencion,
  type RespuestaPersonal,
  type ServicioGestion,
} from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { useHorarios } from '@/api/horarios';
import {
  clavePersonal,
  editarPersonal,
  invalidarTrasCambioPersonal,
  quitarFotoBarbero,
  subirFotoBarbero,
  usePersonalDetalle,
} from '@/api/personal';
import { useServiciosGestion } from '@/api/servicios';
import { useSuscripcion } from '@/api/suscripcion';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { AyudaInfo } from '@/componentes/ayuda-info';
import { CampoTexto } from '@/componentes/campo-texto';
import { EstadoError } from '@/componentes/estado-error';
import { TarjetaQrBarbero } from '@/componentes/tarjeta-qr-barbero';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import { SeccionDestino } from '@/componentes/seccion-destino';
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
import { Skeleton } from '@/componentes/ui/skeleton';
import { Switch } from '@/componentes/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/componentes/ui/tabs';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import { DIAS, resumenDia } from '@/pantallas/gestion-horario-esquema';
import { CargaHorarios, ErrorHorarios } from '@/pantallas/horarios-estados';
import { AvisoErrorPersonal, CargaPersonal, ErrorPersonal } from '@/pantallas/gestion-personal';
import { TrabajosBarbero } from '@/pantallas/gestion-personal-trabajos';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import {
  type CitaConflictoPersonal,
  citasEnConflictoPersonal,
  erroresPorCampo,
  mensajeDeError,
} from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.detallePersonal;
const tPersonal = textos.personal;

// Los exitos van en aviso breve; los errores quedan junto a lo que se intento.
type Aviso = { tipo: 'error'; mensaje: string } | null;

const esquemaPerfilBarbero = z.object({
  nombreVisible: esquemaNombreVisible,
  puedeEditarHorario: z.boolean(),
  serviciosIds: z.array(z.uuid()),
});

type EntradaPerfil = z.input<typeof esquemaPerfilBarbero>;
type SalidaPerfil = z.output<typeof esquemaPerfilBarbero>;

function paginaInicial(estado: unknown): number {
  const pagina = (estado as { pagina?: unknown } | null)?.pagina;
  return typeof pagina === 'number' && pagina >= 1 ? pagina : 1;
}

function mensajeFoto(error: unknown): string {
  return error instanceof ErrorApi && error.codigo === 'DATOS_INVALIDOS'
    ? t.fotoInvalida
    : mensajeDeError(error);
}

function formatearCita(iso: string, zonaHoraria: string): string {
  const fecha = new Intl.DateTimeFormat('es-EC', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: zonaHoraria,
  }).format(new Date(iso));
  const hora = new Intl.DateTimeFormat('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: zonaHoraria,
  }).format(new Date(iso));
  return `${fecha} · ${hora}`;
}

function FotoBarbero({
  barberiaId,
  barbero,
}: {
  barberiaId: string;
  barbero: NonNullable<ElementoPersonal['barbero']>;
}) {
  const clienteConsultas = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<Aviso>(null);

  const invalidar = () =>
    Promise.all([
      clienteConsultas.invalidateQueries({ queryKey: clavePersonal(barberiaId) }),
      invalidarAgendaYDisponibilidad(clienteConsultas, barberiaId),
    ]);

  const subida = useMutation({
    mutationFn: (imagen: File) => subirFotoBarbero(barberiaId, barbero.id, imagen),
    onSuccess: async () => {
      await invalidar();
      avisarExito(t.fotoSubida);
    },
    onError: (error) => setAviso({ tipo: 'error', mensaje: mensajeFoto(error) }),
  });

  const quitada = useMutation({
    mutationFn: () => quitarFotoBarbero(barberiaId, barbero.id),
    onSuccess: async () => {
      await invalidar();
      avisarExito(t.fotoQuitada);
    },
    onError: (error) => setAviso({ tipo: 'error', mensaje: mensajeDeError(error) }),
  });

  const ocupada = subida.isPending || quitada.isPending;

  const elegir = (archivo: File | undefined) => {
    if (!archivo) return;
    if (!portadaValida(archivo)) {
      setAviso({ tipo: 'error', mensaje: t.fotoInvalida });
      return;
    }
    setAviso(null);
    subida.mutate(archivo);
  };

  return (
    <Card role="region" aria-labelledby="titulo-foto-barbero">
      <CardContent className="grid gap-3">
        <h2
          id="titulo-foto-barbero"
          className={cn(tipografia.subtitulo, 'flex items-center gap-1 text-tinta')}
        >
          {t.foto}
          <AyudaInfo aria-label={textos.ayuda(t.foto)}>{t.ayudaFoto}</AyudaInfo>
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          {barbero.urlFoto ? (
            <img
              src={urlArchivo(barbero.urlFoto)}
              alt={t.altFoto(barbero.nombreVisible)}
              className="size-20 rounded-total border border-borde object-cover"
            />
          ) : (
            <div className="flex size-20 items-center justify-center rounded-total border border-dashed border-borde bg-fondo text-texto-secundario">
              <ImageOff aria-hidden="true" strokeWidth={1.75} className="size-6" />
            </div>
          )}
          <div className="grid gap-2">
            {barbero.urlFoto ? null : (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.sinFoto}</p>
            )}
            <input
              ref={entrada}
              type="file"
              accept="image/jpeg,image/png"
              aria-label={t.elegirFoto}
              className="hidden"
              onChange={(evento) => {
                elegir(evento.target.files?.[0]);
                evento.target.value = '';
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={ocupada}
                aria-busy={subida.isPending}
                onClick={() => entrada.current?.click()}
              >
                <ImageUp aria-hidden="true" strokeWidth={1.75} />
                {subida.isPending ? t.subiendoFoto : barbero.urlFoto ? t.cambiarFoto : t.subirFoto}
              </Button>
              {barbero.urlFoto ? (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={ocupada}
                  aria-busy={quitada.isPending}
                  onClick={() => {
                    setAviso(null);
                    quitada.mutate();
                  }}
                >
                  <Trash2 aria-hidden="true" strokeWidth={1.75} />
                  {quitada.isPending ? t.quitandoFoto : t.quitarFoto}
                </Button>
              ) : null}
            </div>
          </div>
        </div>
        {aviso ? <AvisoError mensaje={aviso.mensaje} /> : null}
      </CardContent>
    </Card>
  );
}

function FormularioPerfilBarbero({
  barberiaId,
  elemento,
  barbero,
  servicios,
}: {
  barberiaId: string;
  elemento: ElementoPersonal;
  barbero: NonNullable<ElementoPersonal['barbero']>;
  servicios: ServicioGestion[];
}) {
  const clienteConsultas = useQueryClient();
  const [aviso, setAviso] = useState<Aviso>(null);
  const formulario = useForm<EntradaPerfil, unknown, SalidaPerfil>({
    resolver: zodResolver(esquemaPerfilBarbero),
    defaultValues: {
      nombreVisible: barbero.nombreVisible,
      puedeEditarHorario: barbero.puedeEditarHorario,
      serviciosIds: barbero.servicios,
    },
  });

  const mutacion = useMutation({
    mutationFn: (cambios: EntradaEdicionPersonal) =>
      editarPersonal(barberiaId, elemento.membresiaId, cambios),
    onSuccess: async (actualizado) => {
      if (actualizado.barbero) {
        formulario.reset({
          nombreVisible: actualizado.barbero.nombreVisible,
          puedeEditarHorario: actualizado.barbero.puedeEditarHorario,
          serviciosIds: actualizado.barbero.servicios,
        });
      }
      await invalidarTrasCambioPersonal(clienteConsultas, barberiaId);
      avisarExito(t.guardado);
    },
    onError: (error) => {
      const porCampo = erroresPorCampo(error);
      if (porCampo.nombreVisible) {
        formulario.setError('nombreVisible', { message: porCampo.nombreVisible });
      }
      if (porCampo.serviciosIds) {
        formulario.setError('serviciosIds', { message: porCampo.serviciosIds });
      }
      setAviso({ tipo: 'error', mensaje: mensajeDeError(error) });
    },
  });

  const esBarbero = elemento.rol === 'BARBERO';

  const enviar = (datos: SalidaPerfil) => {
    setAviso(null);
    mutacion.mutate({
      nombreVisible: datos.nombreVisible,
      ...(esBarbero ? { puedeEditarHorario: datos.puedeEditarHorario } : {}),
      serviciosIds: datos.serviciosIds,
    });
  };

  return (
    <Card role="region" aria-labelledby="titulo-perfil-barbero">
      <CardContent className="grid gap-4">
        <h2 id="titulo-perfil-barbero" className={cn(tipografia.subtitulo, 'text-tinta')}>
          {t.perfilTitulo}
        </h2>
        <Form {...formulario}>
          <form
            noValidate
            aria-label={t.perfilTitulo}
            className="grid gap-4"
            onSubmit={formulario.handleSubmit(enviar)}
          >
            {aviso ? <AvisoError mensaje={aviso.mensaje} /> : null}
            <CampoTexto
              control={formulario.control}
              nombre="nombreVisible"
              etiqueta={t.nombreVisible}
              info={t.ayudaNombreVisible}
            />
            {esBarbero ? (
              <FormField
                control={formulario.control}
                name="puedeEditarHorario"
                render={({ field: { value, onChange, ...campo } }) => (
                  <FormItem className="flex flex-row items-center gap-3">
                    <FormControl>
                      <Switch {...campo} checked={value} onCheckedChange={onChange} />
                    </FormControl>
                    <FormLabel className="cursor-pointer">{t.puedeEditarHorario}</FormLabel>
                    <AyudaInfo aria-label={textos.ayuda(t.puedeEditarHorario)}>
                      {t.ayudaPuedeEditarHorario}
                    </AyudaInfo>
                  </FormItem>
                )}
              />
            ) : null}
            <FormField
              control={formulario.control}
              name="serviciosIds"
              render={({ field }) => {
                const elegidos: readonly string[] = field.value ?? [];
                const alternar = (servicioId: string) =>
                  field.onChange(
                    servicios
                      .map((servicio) => servicio.id)
                      .filter((otro) =>
                        otro === servicioId
                          ? !elegidos.includes(servicioId)
                          : elegidos.includes(otro),
                      ),
                  );
                return (
                  <FormItem>
                    <fieldset className="grid gap-2">
                      <legend
                        className={cn(
                          tipografia.textoChico,
                          'mb-2 flex items-center gap-1 font-semibold text-tinta',
                        )}
                      >
                        {t.servicios}
                        <AyudaInfo aria-label={textos.ayuda(t.servicios)}>
                          {t.ayudaServicios}
                        </AyudaInfo>
                      </legend>
                      {servicios.length === 0 ? (
                        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                          {t.sinServiciosCatalogo}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {servicios.map((servicio) => {
                            const elegido = elegidos.includes(servicio.id);
                            return (
                              <button
                                key={servicio.id}
                                type="button"
                                aria-pressed={elegido}
                                onClick={() => alternar(servicio.id)}
                                onBlur={field.onBlur}
                                className={cn(
                                  tipografia.textoChico,
                                  'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-chico border px-3 py-1.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                                  elegido
                                    ? 'border-tinta bg-tinta text-fondo'
                                    : 'border-borde bg-fondo text-tinta hover:bg-superficie',
                                )}
                              >
                                {elegido ? (
                                  <Check aria-hidden="true" strokeWidth={1.75} className="size-4" />
                                ) : null}
                                <span>{servicio.nombre}</span>
                                {servicio.activo ? null : (
                                  <span className="opacity-75">({t.servicioInactivo})</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </fieldset>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
          </form>
        </Form>
        <GuardadoFormulario
          hayCambios={formulario.formState.isDirty}
          guardando={mutacion.isPending}
          alDescartar={() => formulario.reset()}
          alGuardar={() => void formulario.handleSubmit(enviar)()}
        />
      </CardContent>
    </Card>
  );
}

function HorarioPropio({
  barberoId,
  horarios,
}: {
  barberoId: string;
  horarios: HorarioAtencion[];
}) {
  const propias = horarios.filter((fila) => fila.barberoId === barberoId);

  return (
    <SeccionDestino id="horario" etiqueta={t.horarioTitulo} className="grid gap-3">
      <h2
        id="titulo-horario-barbero"
        className={cn(tipografia.subtitulo, 'flex items-center gap-1 text-tinta')}
      >
        {t.horarioTitulo}
        <AyudaInfo aria-label={textos.ayuda(t.horarioTitulo)}>{t.horarioAyuda}</AyudaInfo>
      </h2>
      {propias.length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinHorarioPropio}</p>
      ) : null}
      <ul className="divide-y divide-borde border-y border-borde">
        {DIAS.map((dia) => (
          <li key={dia.slug} className="flex items-baseline gap-6 px-1 py-3">
            <span className={cn(tipografia.cuerpoFuerte, 'w-28 text-tinta')}>{dia.nombre}</span>
            <span className={cn(tipografia.textoChico, 'cifra text-tinta')}>
              {resumenDia(propias.find((otra) => otra.diaSemana === dia.numero))}
            </span>
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" className="justify-self-start">
        <Link to={`/horarios?barbero=${barberoId}`}>{t.editarHorario}</Link>
      </Button>
    </SeccionDestino>
  );
}

// D-151 (T10.343, ajuste 4): misma regla que publicacion.ts de la API. Solo aplica si la barbería
// está publicada y la persona es un barbero activo (o propietario que atiende). Otro barbero cuenta
// solo si está ACTIVO, tiene perfil de barbero y al menos un servicio activo.
function calcularAvisoDespublicacion(opciones: {
  publicada?: boolean;
  elemento: ElementoPersonal;
  personal?: RespuestaPersonal;
  servicios?: ServicioGestion[];
}): string | null {
  const { publicada, elemento, personal, servicios } = opciones;
  if (publicada !== true) return null;
  if (elemento.estado !== 'ACTIVO' || elemento.barbero === null) return null;
  if (!personal || !servicios) return t.avisoDespublicacionPosible;

  const serviciosActivosIds = new Set(
    servicios.filter((servicio) => servicio.activo).map((servicio) => servicio.id),
  );
  const hayOtroBarberoConServicioActivo = personal.datos.some(
    (otro) =>
      otro.membresiaId !== elemento.membresiaId &&
      otro.estado === 'ACTIVO' &&
      otro.barbero !== null &&
      otro.barbero.servicios.some((servicioId) => serviciosActivosIds.has(servicioId)),
  );
  if (hayOtroBarberoConServicioActivo) return null;

  return personal.meta.total > personal.datos.length
    ? t.avisoDespublicacionPosible
    : t.avisoDespublicacionSeguro;
}

function TarjetaAtencionPropietario({
  barberiaId,
  elemento,
  zonaHoraria,
  avisoDespublicacion,
}: {
  barberiaId: string;
  elemento: ElementoPersonal;
  zonaHoraria?: string;
  avisoDespublicacion: string | null;
}) {
  const clienteConsultas = useQueryClient();
  const { recargarPerfil } = useSesion();
  const suscripcion = useSuscripcion(barberiaId);
  const [errorAtencion, setErrorAtencion] = useState<unknown>(null);
  const [conflictos, setConflictos] = useState<CitaConflictoPersonal[]>([]);
  const [confirmar, setConfirmar] = useState(false);

  const mutacion = useMutation({
    mutationFn: (atiende: boolean) => editarPersonal(barberiaId, elemento.membresiaId, { atiende }),
    onSuccess: async (_actualizado, atiende) => {
      setErrorAtencion(null);
      setConflictos([]);
      await invalidarTrasCambioPersonal(clienteConsultas, barberiaId);
      await recargarPerfil().catch(() => null);
      avisarExito(atiende ? tPersonal.atencionActivada : t.dejoDeAtender);
    },
    onError: (error) => {
      setConflictos(citasEnConflictoPersonal(error));
      setErrorAtencion(error);
      if (error instanceof ErrorApi && error.codigo === 'LIMITE_BARBEROS') {
        void suscripcion.refetch();
      }
    },
  });

  const cambiarAtencion = (atiende: boolean) => {
    setErrorAtencion(null);
    setConflictos([]);
    mutacion.mutate(atiende);
  };

  const atiende = elemento.barbero !== null;

  return (
    <Card role="region" aria-labelledby="titulo-atencion-propietario">
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-atencion-propietario" className={cn(tipografia.subtitulo, 'text-tinta')}>
            {t.atencionTitulo}
          </h2>
          <Badge variant={atiende ? 'exito' : 'neutra'}>
            {atiende ? tPersonal.propietarioAtiende : tPersonal.roles.PROPIETARIO}
          </Badge>
        </div>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {atiende ? t.atencionActivaMensaje : t.atencionInactivaMensaje}
        </p>
        {errorAtencion ? (
          <AvisoErrorPersonal error={errorAtencion} estadoSuscripcion={suscripcion.data?.estado} />
        ) : null}
        {conflictos.length > 0 ? (
          <div className="grid gap-2 rounded-chico border border-aviso bg-fondo p-4">
            <p className={cn(tipografia.textoChico, 'font-semibold text-aviso')}>
              {t.citasConflictoDejarDeAtender}
            </p>
            {zonaHoraria ? (
              <ul className="grid gap-1">
                {conflictos.map((cita) => (
                  <li
                    key={cita.id}
                    className={cn(tipografia.textoChico, 'cifra text-tinta first-letter:uppercase')}
                  >
                    {formatearCita(cita.iniciaEn, zonaHoraria)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')} role="status">
                {textos.horarios.afectadasCargando}
              </p>
            )}
          </div>
        ) : null}
        <div>
          {atiende ? (
            <Button
              type="button"
              variant="outline"
              disabled={mutacion.isPending}
              aria-busy={mutacion.isPending}
              onClick={() => {
                setErrorAtencion(null);
                setConflictos([]);
                setConfirmar(true);
              }}
            >
              {mutacion.isPending ? t.dejandoDeAtender : t.dejarDeAtender}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="border-borde-secundario"
              disabled={mutacion.isPending}
              aria-busy={mutacion.isPending}
              onClick={() => cambiarAtencion(true)}
            >
              {mutacion.isPending ? tPersonal.activandoAtencion : tPersonal.yoTambienAtiendo}
            </Button>
          )}
        </div>
      </CardContent>
      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.dejarDeAtenderTitulo}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.dejarDeAtenderDescripcion}
              {avisoDespublicacion ? ` ${avisoDespublicacion}` : ''}
              {elemento.citasFuturas > 0 ? ` ${t.desactivarCitas(elemento.citasFuturas)}` : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{textos.guardado.cancelar}</AlertDialogCancel>
            <AlertDialogAction onClick={() => cambiarAtencion(false)}>
              {t.dejarDeAtenderConfirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function EstadoMembresia({
  barberiaId,
  elemento,
  zonaHoraria,
  avisoDespublicacion,
}: {
  barberiaId: string;
  elemento: ElementoPersonal;
  zonaHoraria?: string;
  avisoDespublicacion: string | null;
}) {
  const clienteConsultas = useQueryClient();
  const suscripcion = useSuscripcion(barberiaId);
  const [errorEstado, setErrorEstado] = useState<unknown>(null);
  const [conflictos, setConflictos] = useState<CitaConflictoPersonal[]>([]);
  const [confirmar, setConfirmar] = useState(false);

  const mutacion = useMutation({
    mutationFn: (estado: 'ACTIVO' | 'INACTIVO') =>
      editarPersonal(barberiaId, elemento.membresiaId, { estado }),
    onSuccess: async (_actualizado, estado) => {
      setConflictos([]);
      setErrorEstado(null);
      await invalidarTrasCambioPersonal(clienteConsultas, barberiaId);
      const mensaje =
        estado === 'ACTIVO'
          ? t.reactivado
          : elemento.estado === 'INVITADO'
            ? t.invitacionCancelada
            : t.desactivado;
      avisarExito(mensaje);
    },
    onError: (error) => {
      setConflictos(citasEnConflictoPersonal(error));
      setErrorEstado(error);
      if (error instanceof ErrorApi && error.codigo === 'LIMITE_BARBEROS') {
        void suscripcion.refetch();
      }
    },
  });

  const cambiarEstado = (estado: 'ACTIVO' | 'INACTIVO') => {
    setErrorEstado(null);
    setConflictos([]);
    mutacion.mutate(estado);
  };

  const nombre = elemento.barbero?.nombreVisible ?? elemento.usuario.nombre;
  const mensajeActual =
    elemento.estado === 'INACTIVO'
      ? elemento.barbero !== null
        ? t.inactivoConPerfilMensaje
        : t.inactivoSinPerfilMensaje
      : elemento.estado === 'INVITADO'
        ? t.invitadoMensaje
        : null;
  const invitado = elemento.estado === 'INVITADO';
  const variante =
    elemento.estado === 'ACTIVO' ? 'exito' : elemento.estado === 'INVITADO' ? 'aviso' : 'neutra';

  return (
    <Card role="region" aria-labelledby="titulo-estado-membresia">
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titulo-estado-membresia" className={cn(tipografia.subtitulo, 'text-tinta')}>
            {t.estadoTitulo}
          </h2>
          <Badge variant={variante}>{tPersonal.estados[elemento.estado]}</Badge>
        </div>
        {mensajeActual ? (
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{mensajeActual}</p>
        ) : null}
        {errorEstado ? (
          <AvisoErrorPersonal error={errorEstado} estadoSuscripcion={suscripcion.data?.estado} />
        ) : null}
        {conflictos.length > 0 ? (
          <div className="grid gap-2 rounded-chico border border-aviso bg-fondo p-4">
            <p className={cn(tipografia.textoChico, 'font-semibold text-aviso')}>
              {t.citasConflictoTitulo}
            </p>
            {zonaHoraria ? (
              <ul className="grid gap-1">
                {conflictos.map((cita) => (
                  <li
                    key={cita.id}
                    className={cn(tipografia.textoChico, 'cifra text-tinta first-letter:uppercase')}
                  >
                    {formatearCita(cita.iniciaEn, zonaHoraria)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')} role="status">
                {textos.horarios.afectadasCargando}
              </p>
            )}
          </div>
        ) : null}
        <div>
          {elemento.estado === 'ACTIVO' || invitado ? (
            <Button
              type="button"
              variant="outline"
              disabled={mutacion.isPending}
              aria-busy={mutacion.isPending}
              onClick={() => {
                setErrorEstado(null);
                setConflictos([]);
                setConfirmar(true);
              }}
            >
              {mutacion.isPending
                ? invitado
                  ? t.cancelandoInvitacion
                  : t.desactivando
                : invitado
                  ? t.cancelarInvitacion
                  : t.desactivar}
            </Button>
          ) : null}
          {elemento.estado === 'INACTIVO' && elemento.barbero !== null ? (
            <Button
              type="button"
              variant="outline"
              disabled={mutacion.isPending}
              aria-busy={mutacion.isPending}
              onClick={() => cambiarEstado('ACTIVO')}
            >
              {mutacion.isPending ? t.reactivando : t.reactivar}
            </Button>
          ) : null}
          {elemento.estado === 'INACTIVO' && elemento.barbero === null ? (
            <Button asChild variant="outline">
              <Link to="/equipo/invitar">
                <UserPlus aria-hidden="true" strokeWidth={1.75} />
                {t.irAInvitar}
              </Link>
            </Button>
          ) : null}
        </div>
      </CardContent>
      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {invitado ? t.cancelarInvitacionTitulo : t.desactivarTitulo(nombre)}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {invitado ? t.cancelarInvitacionDescripcion : t.desactivarDescripcion}
              {!invitado && avisoDespublicacion ? ` ${avisoDespublicacion}` : ''}
              {!invitado && elemento.citasFuturas > 0
                ? ` ${t.desactivarCitas(elemento.citasFuturas)}`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{textos.guardado.cancelar}</AlertDialogCancel>
            <AlertDialogAction onClick={() => cambiarEstado('INACTIVO')}>
              {invitado ? t.cancelarInvitacionConfirmar : t.desactivarConfirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

export function GestionPersonalDetalle() {
  const { membresiaId } = useParams();
  const { state } = useLocation();
  const { barberiaId, membresia } = useBarberiaActiva();
  const consultaBarberia = useBarberiaGestion();
  const consultaPersonal = usePersonalDetalle(membresiaId, paginaInicial(state));
  const consultaServicios = useServiciosGestion();
  const consultaHorarios = useHorarios();

  const elemento = consultaPersonal.data?.datos.find((item) => item.membresiaId === membresiaId);
  const avisoDespublicacion = elemento
    ? calcularAvisoDespublicacion({
        publicada: consultaBarberia.data?.publicada,
        elemento,
        personal: consultaPersonal.data,
        servicios: consultaServicios.data,
      })
    : null;
  const zonaHoraria = consultaBarberia.data?.zonaHoraria;
  const titulo = elemento ? (elemento.barbero?.nombreVisible ?? elemento.usuario.nombre) : t.titulo;
  const esPropioPropietario =
    elemento !== undefined &&
    elemento.rol === 'PROPIETARIO' &&
    elemento.estado === 'ACTIVO' &&
    elemento.membresiaId === membresia?.id;
  const conCitasFuturas =
    elemento !== undefined && elemento.barbero !== null && elemento.estado !== 'INVITADO';

  return (
    <Pagina
      titulo={titulo}
      migas={[
        { texto: textos.panel.equipo, ruta: '/equipo' },
        { texto: elemento ? titulo : textos.migas.detalle },
      ]}
    >
      {consultaPersonal.isPending ? <CargaPersonal /> : null}
      {consultaPersonal.isError ? (
        <ErrorPersonal
          error={consultaPersonal.error}
          alReintentar={() => void consultaPersonal.refetch()}
        />
      ) : null}
      {consultaPersonal.data && !elemento ? <AvisoError mensaje={t.noEncontrado} /> : null}
      {elemento && barberiaId ? (
        <div className="grid gap-6">
          {conCitasFuturas ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.citasFuturas(elemento.citasFuturas)}
              </p>
              <Button asChild variant="outline">
                <Link to={`/equipo/${elemento.membresiaId}/citas`} state={state}>
                  {textos.citasBarbero.verCitas}
                </Link>
              </Button>
            </div>
          ) : null}
          {elemento.barbero ? (
            <Tabs defaultValue="perfil" key={elemento.membresiaId}>
              <TabsList aria-label={t.pestanas}>
                <TabsTrigger value="perfil">{t.pestanaPerfil}</TabsTrigger>
                <TabsTrigger value="trabajos">{t.pestanaTrabajos}</TabsTrigger>
              </TabsList>
              <TabsContent value="perfil" className="grid gap-6">
                <FotoBarbero barberiaId={barberiaId} barbero={elemento.barbero} />
                {elemento.estado === 'ACTIVO' ? (
                  <TarjetaQrBarbero
                    barberiaId={barberiaId}
                    perfilId={elemento.barbero.id}
                    nombreBarbero={elemento.barbero.nombreVisible}
                  />
                ) : null}
                {consultaServicios.isPending ? <Skeleton className="h-48 w-full" /> : null}
                {consultaServicios.isError ? (
                  <EstadoError
                    mensaje={`${textos.servicios.errorCarga} ${mensajeDeError(consultaServicios.error)}`}
                    textoReintentar={textos.servicios.reintentar}
                    alReintentar={() => void consultaServicios.refetch()}
                  />
                ) : null}
                {consultaServicios.data ? (
                  <SeccionDestino
                    id="servicios"
                    etiqueta={textos.configuracion.pasos.EQUIPO.titulo}
                  >
                    <FormularioPerfilBarbero
                      key={elemento.membresiaId}
                      barberiaId={barberiaId}
                      elemento={elemento}
                      barbero={elemento.barbero}
                      servicios={consultaServicios.data}
                    />
                  </SeccionDestino>
                ) : null}
                {consultaHorarios.isPending ? <CargaHorarios /> : null}
                {consultaHorarios.isError ? (
                  <ErrorHorarios
                    error={consultaHorarios.error}
                    alReintentar={() => void consultaHorarios.refetch()}
                  />
                ) : null}
                {consultaHorarios.data ? (
                  <HorarioPropio barberoId={elemento.barbero.id} horarios={consultaHorarios.data} />
                ) : null}
                {esPropioPropietario ? (
                  <TarjetaAtencionPropietario
                    barberiaId={barberiaId}
                    elemento={elemento}
                    zonaHoraria={zonaHoraria}
                    avisoDespublicacion={avisoDespublicacion}
                  />
                ) : null}
                <EstadoMembresia
                  barberiaId={barberiaId}
                  elemento={elemento}
                  zonaHoraria={zonaHoraria}
                  avisoDespublicacion={avisoDespublicacion}
                />
              </TabsContent>
              <TabsContent value="trabajos">
                <TrabajosBarbero barberiaId={barberiaId} barbero={elemento.barbero} />
              </TabsContent>
            </Tabs>
          ) : (
            <>
              {esPropioPropietario ? (
                <SeccionDestino id="atencion" etiqueta={t.atencionTitulo}>
                  <TarjetaAtencionPropietario
                    barberiaId={barberiaId}
                    elemento={elemento}
                    zonaHoraria={zonaHoraria}
                    avisoDespublicacion={avisoDespublicacion}
                  />
                </SeccionDestino>
              ) : null}
              <SeccionDestino id="estado" etiqueta={textos.configuracion.verInvitacion}>
                <EstadoMembresia
                  barberiaId={barberiaId}
                  elemento={elemento}
                  zonaHoraria={zonaHoraria}
                  avisoDespublicacion={avisoDespublicacion}
                />
              </SeccionDestino>
            </>
          )}
        </div>
      ) : null}
    </Pagina>
  );
}
