// /barberia (ADM-01, E4B.P T8.64, nodo 17:1333): nombre, descripcion autoajustable, direccion y
// telefono con formato legible en la vista previa unificada con la portada (una sola imagen), mas
// ubicacion en el mapa. El panel valida antes de enviar; la API valida de nuevo.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageOff, ImageUp, MapPin, Phone, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';

import {
  claveBarberia,
  editarBarberia,
  portadaValida,
  quitarPortada,
  subirPortada,
  sugerirDescripcionBarberia,
} from '@/api/barberias';
import { ErrorApi, urlArchivo } from '@/api/cliente';
import {
  camposRedesSocialesVacios,
  type DetalleBarberia,
  esquemaRedesSociales,
  esquemaRegistroBarberia,
} from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { invalidarPanel, useConfiguracion } from '@/api/panel';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { BotonSugerirDescripcion } from '@/componentes/boton-sugerir-descripcion';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoTexto } from '@/componentes/campo-texto';
import { EstadoError } from '@/componentes/estado-error';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { CamposRedesSociales } from '@/componentes/campos-redes-sociales';
import { Pagina } from '@/componentes/pagina';
import { SeccionDestino } from '@/componentes/seccion-destino';
import { SelectorUbicacion, type Ubicacion } from '@/componentes/selector-ubicacion';
import { TarjetaQrBarberia } from '@/componentes/tarjeta-qr-barberia';
import { TarjetaVisibilidadBarberia } from '@/componentes/tarjeta-visibilidad-barberia';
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
import { Form } from '@/componentes/ui/form';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { textosRedesSociales } from '@/textos/redes-sociales';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { formatearTelefono } from '@/utilidades/telefono';

const t = textos.datosBarberia;

const esquemaFormulario = esquemaRegistroBarberia.extend({ redesSociales: esquemaRedesSociales });
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const CAMPOS = ['nombre', 'descripcion', 'direccion', 'telefono'] as const;
const ID_FORMULARIO = 'formulario-barberia';

function valoresIniciales(barberia: DetalleBarberia): Entrada {
  return {
    nombre: barberia.nombre,
    descripcion: barberia.descripcion ?? '',
    direccion: barberia.direccion,
    telefono: barberia.telefono,
    redesSociales: { ...camposRedesSocialesVacios, ...barberia.redesSociales },
  };
}

function ubicacionDe({
  latitud,
  longitud,
}: Pick<DetalleBarberia, 'latitud' | 'longitud'>): Ubicacion | null {
  return latitud === null || longitud === null ? null : { latitud, longitud };
}

function mensajePortada(error: unknown): string {
  return error instanceof ErrorApi && error.codigo === 'DATOS_INVALIDOS'
    ? t.portadaInvalida
    : mensajeDeError(error);
}

// T8.64: une la vista previa y la gestión de portada en una sola tarjeta para que la foto
// aparezca una única vez, junto al nombre, dirección y teléfono formateado.
function VistaPreviaYPortada({
  barberia,
  nombre,
  direccion,
  telefono,
}: {
  barberia: DetalleBarberia;
  nombre: string;
  direccion: string;
  telefono: string;
}) {
  const clienteConsultas = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);

  const actualizar = (urlPortada: string | null) =>
    clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberia.id), (actual) =>
      actual ? { ...actual, urlPortada } : actual,
    );

  const subida = useMutation({
    mutationFn: (imagen: File) => subirPortada(barberia.id, imagen),
    onSuccess: ({ urlPortada }) => {
      actualizar(urlPortada);
      void invalidarPanel(clienteConsultas, barberia.id);
      avisarExito(t.portadaSubida);
    },
    onError: (falla) => setError(mensajePortada(falla)),
  });

  const quitada = useMutation({
    mutationFn: () => quitarPortada(barberia.id),
    onSuccess: () => {
      actualizar(null);
      void invalidarPanel(clienteConsultas, barberia.id);
      avisarExito(t.portadaQuitada);
    },
    onError: (falla) => setError(mensajeDeError(falla)),
  });

  const ocupada = subida.isPending || quitada.isPending;
  const telefonoVisible = formatearTelefono(telefono);

  const elegir = (archivo: File | undefined) => {
    if (!archivo) return;
    if (!portadaValida(archivo)) {
      setError(t.portadaInvalida);
      return;
    }
    setError(null);
    subida.mutate(archivo);
  };

  return (
    <Card>
      <CardContent className="grid gap-4">
        <h2 id="titulo-vista-previa" className={cn(tipografia.subtitulo, 'text-tinta')}>
          {t.vistaPrevia}
        </h2>

        <div className="overflow-hidden rounded-tarjeta border border-borde bg-fondo">
          {barberia.urlPortada ? (
            <img
              src={urlArchivo(barberia.urlPortada)}
              alt={t.altPortada(barberia.nombre)}
              className="aspect-[3/1] w-full object-cover"
            />
          ) : (
            <div className="flex aspect-[3/1] w-full flex-col items-center justify-center gap-2 border-b border-dashed border-borde bg-superficie text-texto-secundario">
              <ImageOff aria-hidden="true" strokeWidth={1.75} className="size-8" />
              <p className={tipografia.textoChico}>{t.sinPortada}</p>
            </div>
          )}
          <div className="grid gap-1 p-4">
            <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')} data-testid="vista-nombre">
              {nombre}
            </p>
            <p
              className={cn(
                tipografia.textoChico,
                'flex items-center gap-1.5 text-texto-secundario',
              )}
              data-testid="vista-direccion"
            >
              <MapPin aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
              {direccion}
            </p>
            {telefonoVisible ? (
              <p
                className={cn(
                  tipografia.textoChico,
                  'flex items-center gap-1.5 text-texto-secundario tabular-nums',
                )}
                data-testid="vista-telefono"
              >
                <Phone aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
                {telefonoVisible}
              </p>
            ) : null}
          </div>
        </div>

        {error ? <AvisoError mensaje={error} /> : null}
        <input
          ref={entrada}
          type="file"
          accept="image/jpeg,image/png"
          aria-label={t.elegirPortada}
          className="hidden"
          onChange={(evento) => {
            elegir(evento.target.files?.[0]);
            // Permite volver a elegir el mismo archivo.
            evento.target.value = '';
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={ocupada}
            aria-busy={subida.isPending}
            onClick={() => entrada.current?.click()}
          >
            <ImageUp aria-hidden="true" strokeWidth={1.75} />
            {subida.isPending
              ? t.subiendoPortada
              : barberia.urlPortada
                ? t.cambiarPortada
                : t.subirPortada}
          </Button>
          {barberia.urlPortada ? (
            <Button
              type="button"
              variant="ghost"
              disabled={ocupada}
              aria-busy={quitada.isPending}
              onClick={() => {
                setError(null);
                setConfirmarQuitar(true);
              }}
            >
              <Trash2 aria-hidden="true" strokeWidth={1.75} />
              {quitada.isPending ? t.quitandoPortada : t.quitarPortada}
            </Button>
          ) : null}
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.ayudaPortada}</p>
        </div>

        <AlertDialog open={confirmarQuitar} onOpenChange={setConfirmarQuitar}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.quitarPortadaTitulo}</AlertDialogTitle>
              <AlertDialogDescription>{t.quitarPortadaDescripcion}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{textos.guardado.cancelar}</AlertDialogCancel>
              <AlertDialogAction onClick={() => quitada.mutate()}>
                {t.quitarPortada}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

function ContenidoBarberia({ barberia }: { barberia: DetalleBarberia }) {
  const publicada = useConfiguracion().data?.publicada ?? barberia.publicada;
  const clienteConsultas = useQueryClient();
  const { recargarPerfil } = useSesion();
  const [ubicacion, setUbicacion] = useState<Ubicacion | null>(ubicacionDe(barberia));
  // Si la barberia se recarga con otra ubicacion, el pin la sigue, salvo que haya un cambio sin guardar.
  const [ubicacionBase, setUbicacionBase] = useState<Ubicacion | null>(ubicacionDe(barberia));
  const nuevaBase = ubicacionDe(barberia);
  if (
    nuevaBase?.latitud !== ubicacionBase?.latitud ||
    nuevaBase?.longitud !== ubicacionBase?.longitud
  ) {
    const sinCambios =
      ubicacion?.latitud === ubicacionBase?.latitud &&
      ubicacion?.longitud === ubicacionBase?.longitud;
    setUbicacionBase(nuevaBase);
    if (sinCambios) setUbicacion(nuevaBase);
  }
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: valoresIniciales(barberia),
  });
  const [avisoSugerencia, setAvisoSugerencia] = useState<string | null>(null);

  const pedirSugerenciaBarberia = async (senal: AbortSignal): Promise<string | null> => {
    const valores = formulario.getValues();
    const nombreActual = (valores.nombre ?? '').trim();
    const direccionActual = (valores.direccion ?? '').trim();
    const { descripcion } = await sugerirDescripcionBarberia(
      barberia.id,
      {
        ...(nombreActual.length >= 3 ? { nombre: nombreActual } : {}),
        ...(direccionActual.length >= 3 ? { direccion: direccionActual } : {}),
      },
      senal,
    );
    return descripcion;
  };

  const mutacion = useMutation({
    // La descripcion vacia sale null del esquema; la API la borra con ''.
    // D-58: latitud y longitud viajan juntas, y solo si el pin cambio.
    mutationFn: ({ descripcion, redesSociales, ...datos }: Salida) => {
      const original = ubicacionDe(barberia);
      const cambio =
        ubicacion?.latitud !== original?.latitud || ubicacion?.longitud !== original?.longitud;
      return editarBarberia(barberia.id, {
        ...datos,
        descripcion: descripcion ?? '',
        ...(formulario.formState.dirtyFields.redesSociales ? { redesSociales } : {}),
        ...(cambio
          ? { latitud: ubicacion?.latitud ?? null, longitud: ubicacion?.longitud ?? null }
          : {}),
      });
    },
    onSuccess: async (editada) => {
      const { nombre, descripcion, direccion, telefono, urlPortada, latitud, longitud, publicada } =
        editada;
      const redesSociales = editada.redesSociales ?? barberia.redesSociales ?? {};
      clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberia.id), (actual) =>
        actual
          ? {
              ...actual,
              nombre,
              descripcion,
              direccion,
              telefono,
              urlPortada,
              publicada,
              latitud,
              longitud,
              redesSociales,
            }
          : actual,
      );
      void invalidarPanel(clienteConsultas, barberia.id);
      setUbicacion(ubicacionDe({ latitud, longitud }));
      formulario.reset({
        nombre,
        descripcion: descripcion ?? '',
        direccion,
        telefono,
        redesSociales: { ...camposRedesSocialesVacios, ...redesSociales },
      });
      avisarExito(t.guardado);
      // El nombre tambien sale en GET /usuarios/yo (menu y conmutador); si falla, el
      // formulario ya muestra los datos guardados.
      await recargarPerfil().catch(() => undefined);
    },
    onError: (error) => {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  const original = ubicacionDe(barberia);
  const ubicacionCambio =
    ubicacion?.latitud !== original?.latitud || ubicacion?.longitud !== original?.longitud;
  const hayCambios = formulario.formState.isDirty || ubicacionCambio;
  const guardar = formulario.handleSubmit((datos) => mutacion.mutate(datos));
  const [nombre, direccion, telefono] = useWatch({
    control: formulario.control,
    name: ['nombre', 'direccion', 'telefono'],
  });
  const telefonoFormateado = formatearTelefono(telefono);
  const ayudaTelefono =
    telefonoFormateado && telefonoFormateado !== (telefono ?? '').trim()
      ? `Se muestra a los clientes como ${telefonoFormateado}`
      : undefined;

  return (
    <Pagina titulo={t.titulo} ancho="ancho">
      <div className="grid min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-6">
          <Form {...formulario}>
            <form
              id={ID_FORMULARIO}
              noValidate
              aria-label={t.titulo}
              className="grid min-w-0 gap-6"
              onSubmit={(evento) => void guardar(evento)}
            >
              <SeccionDestino id="datos" etiqueta={textos.configuracion.pasos.DATOS.titulo}>
                <Card className="min-w-0">
                  <CardContent className="grid min-w-0 gap-4">
                    {mutacion.isError ? (
                      <AvisoError mensaje={mensajeDeError(mutacion.error)} />
                    ) : null}
                    <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />
                    <CampoAreaTexto
                      control={formulario.control}
                      nombre="descripcion"
                      etiqueta={t.descripcion}
                      info={t.ayudaDescripcion}
                      autoAjustar
                      accion={
                        <BotonSugerirDescripcion
                          alPedir={pedirSugerenciaBarberia}
                          alSugerir={(descripcion) => {
                            setAvisoSugerencia(null);
                            formulario.setValue('descripcion', descripcion, {
                              shouldDirty: true,
                              shouldValidate: true,
                            });
                          }}
                          alAviso={setAvisoSugerencia}
                        />
                      }
                      pie={
                        avisoSugerencia ? (
                          <p
                            role="status"
                            className={cn(tipografia.textoChico, 'text-texto-secundario')}
                          >
                            {avisoSugerencia}
                          </p>
                        ) : null
                      }
                    />
                    <CampoTexto
                      control={formulario.control}
                      nombre="direccion"
                      etiqueta={t.direccion}
                      autoComplete="street-address"
                    />
                    <CampoTexto
                      control={formulario.control}
                      nombre="telefono"
                      etiqueta={t.telefono}
                      ayuda={ayudaTelefono}
                      type="tel"
                      autoComplete="tel"
                    />
                  </CardContent>
                </Card>
              </SeccionDestino>

              <Card className="min-w-0">
                <CardContent className="grid gap-4">
                  <div>
                    <h2 className="subtitulo text-tinta">{textosRedesSociales.titulo}</h2>
                    <p className="texto-chico text-texto-secundario">
                      {textosRedesSociales.descripcion}
                    </p>
                  </div>
                  <CamposRedesSociales control={formulario.control} />
                </CardContent>
              </Card>

              <SeccionDestino id="ubicacion" etiqueta={textos.configuracion.pasos.UBICACION.titulo}>
                <Card>
                  <CardContent>
                    <SelectorUbicacion
                      valor={ubicacion}
                      alCambiar={setUbicacion}
                      etiqueta={t.ubicacion}
                      puedeQuitar={!publicada}
                      ayuda={publicada ? t.moverPinPublicado : undefined}
                    />
                  </CardContent>
                </Card>
              </SeccionDestino>
            </form>
          </Form>
          <TarjetaVisibilidadBarberia barberia={barberia} />
          <SeccionDestino id="enlace-qr" etiqueta={textos.configuracion.verEnlace}>
            <TarjetaQrBarberia barberiaId={barberia.id} nombreBarberia={barberia.nombre} />
          </SeccionDestino>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="grid gap-1">
                <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>
                  {textos.propiedad.tarjetaTitulo}
                </h2>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {textos.propiedad.tarjetaDescripcion}
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to="/barberia/propiedad">{textos.propiedad.tarjetaBoton}</Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        <SeccionDestino
          id="portada"
          etiqueta={textos.configuracion.pasos.PORTADA.titulo}
          className="lg:sticky lg:top-6"
        >
          <VistaPreviaYPortada
            barberia={barberia}
            nombre={nombre ?? ''}
            direccion={direccion ?? ''}
            telefono={telefono ?? ''}
          />
        </SeccionDestino>
      </div>
      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => {
          formulario.reset(valoresIniciales(barberia));
          setUbicacion(ubicacionDe(barberia));
        }}
        alGuardar={() => void guardar()}
      />
    </Pagina>
  );
}

function CargaBarberia() {
  return (
    <Pagina titulo={t.titulo} ancho="ancho">
      <div
        role="status"
        aria-label={textos.gestion.cargando}
        className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
      >
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </Pagina>
  );
}

export function GestionDatos() {
  const consulta = useBarberiaGestion();

  if (consulta.isPending) return <CargaBarberia />;
  if (consulta.isError) {
    return (
      <Pagina titulo={t.titulo} ancho="ancho">
        <EstadoError
          mensaje={`${textos.gestion.errorCarga} ${mensajeDeError(consulta.error)}`}
          textoReintentar={textos.gestion.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      </Pagina>
    );
  }
  return <ContenidoBarberia key={consulta.data.id} barberia={consulta.data} />;
}
