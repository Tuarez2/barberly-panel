// /barberia (ADM-01, nodo 17:1333): nombre, descripcion, direccion y telefono con las reglas de
// POST /barberias (PATCH /barberias/:id) y la portada (PUT y DELETE /barberias/:id/portada). El panel
// valida antes de enviar; la API valida de nuevo, tambien el contenido de la imagen.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ImageOff, ImageUp, MapPin, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';

import { invalidarPanel } from '@/api/panel';
import {
  claveBarberia,
  editarBarberia,
  portadaValida,
  quitarPortada,
  subirPortada,
  sugerirDescripcionBarberia,
} from '@/api/barberias';
import { ErrorApi, urlArchivo } from '@/api/cliente';
import { type DetalleBarberia, esquemaRegistroBarberia } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { BotonSugerirDescripcion } from '@/componentes/boton-sugerir-descripcion';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoTexto } from '@/componentes/campo-texto';
import { EstadoError } from '@/componentes/estado-error';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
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
import { SelectorUbicacion, type Ubicacion } from '@/componentes/selector-ubicacion';
import { Form } from '@/componentes/ui/form';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.datosBarberia;

// Mismas reglas que POST /barberias; aqui se envian los cuatro campos.
type Entrada = z.input<typeof esquemaRegistroBarberia>;
type Salida = z.output<typeof esquemaRegistroBarberia>;

const CAMPOS = ['nombre', 'descripcion', 'direccion', 'telefono'] as const;

function valoresIniciales(barberia: DetalleBarberia): Entrada {
  return {
    nombre: barberia.nombre,
    descripcion: barberia.descripcion ?? '',
    direccion: barberia.direccion,
    telefono: barberia.telefono,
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

function Portada({ barberia }: { barberia: DetalleBarberia }) {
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
    <section aria-labelledby="titulo-portada" className="grid gap-3">
      <h2 id="titulo-portada" className={cn(tipografia.subtitulo, 'text-tinta')}>
        {t.portada}
      </h2>
      {barberia.urlPortada ? (
        <img
          src={urlArchivo(barberia.urlPortada)}
          alt={t.altPortada(barberia.nombre)}
          className="aspect-[3/1] w-full rounded-tarjeta border border-borde object-cover"
        />
      ) : (
        <div className="flex aspect-[3/1] w-full flex-col items-center justify-center gap-2 rounded-tarjeta border border-dashed border-borde bg-superficie text-texto-secundario">
          <ImageOff aria-hidden="true" strokeWidth={1.75} className="size-8" />
          <p className={tipografia.textoChico}>{t.sinPortada}</p>
        </div>
      )}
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
    </section>
  );
}

const ID_FORMULARIO = 'formulario-barberia';

function VistaPrevia({
  urlPortada,
  nombre,
  direccion,
}: {
  urlPortada: string | null;
  nombre: string;
  direccion: string;
}) {
  return (
    <section aria-labelledby="titulo-vista-previa" className="grid gap-3">
      <h2 id="titulo-vista-previa" className={cn(tipografia.subtitulo, 'text-tinta')}>
        {t.vistaPrevia}
      </h2>
      <div className="overflow-hidden rounded-tarjeta border border-borde bg-fondo">
        {urlPortada ? (
          <img src={urlArchivo(urlPortada)} alt="" className="aspect-[3/1] w-full object-cover" />
        ) : (
          <div className="flex aspect-[3/1] w-full items-center justify-center bg-borde/40">
            <ImageOff
              aria-hidden="true"
              strokeWidth={1.75}
              className="size-8 text-texto-secundario"
            />
          </div>
        )}
        <div className="grid gap-1 p-4">
          <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')} data-testid="vista-nombre">
            {nombre}
          </p>
          <p
            className={cn(tipografia.textoChico, 'flex items-center gap-1 text-texto-secundario')}
            data-testid="vista-direccion"
          >
            <MapPin aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
            {direccion}
          </p>
        </div>
      </div>
    </section>
  );
}

function ContenidoBarberia({ barberia }: { barberia: DetalleBarberia }) {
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
    resolver: zodResolver(esquemaRegistroBarberia),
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
    mutationFn: ({ descripcion, ...datos }: Salida) => {
      const original = ubicacionDe(barberia);
      const cambio =
        ubicacion?.latitud !== original?.latitud || ubicacion?.longitud !== original?.longitud;
      return editarBarberia(barberia.id, {
        ...datos,
        descripcion: descripcion ?? '',
        ...(cambio
          ? { latitud: ubicacion?.latitud ?? null, longitud: ubicacion?.longitud ?? null }
          : {}),
      });
    },
    onSuccess: async (editada) => {
      const { nombre, descripcion, direccion, telefono, urlPortada, latitud, longitud } = editada;
      clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberia.id), (actual) =>
        actual
          ? { ...actual, nombre, descripcion, direccion, telefono, urlPortada, latitud, longitud }
          : actual,
      );
      void invalidarPanel(clienteConsultas, barberia.id);
      setUbicacion(ubicacionDe({ latitud, longitud }));
      formulario.reset({ nombre, descripcion: descripcion ?? '', direccion, telefono });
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
  const [nombre, direccion] = useWatch({
    control: formulario.control,
    name: ['nombre', 'direccion'],
  });

  return (
    <Pagina
      titulo={t.titulo}
      acciones={
        <Button
          type="submit"
          form={ID_FORMULARIO}
          disabled={!hayCambios || mutacion.isPending}
          aria-busy={mutacion.isPending}
        >
          {mutacion.isPending ? textos.guardado.guardando : textos.guardado.guardar}
        </Button>
      }
    >
      <Form {...formulario}>
        <form
          id={ID_FORMULARIO}
          noValidate
          aria-label={t.titulo}
          className="grid items-start gap-6 lg:grid-cols-2"
          onSubmit={(evento) => void guardar(evento)}
        >
          <Card>
            <CardContent className="grid gap-4">
              {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
              <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />
              <CampoAreaTexto
                control={formulario.control}
                nombre="descripcion"
                etiqueta={t.descripcion}
                info={t.ayudaDescripcion}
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
                    <p role="status" className={cn(tipografia.textoChico, 'text-texto-secundario')}>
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
                type="tel"
                autoComplete="tel"
              />
            </CardContent>
          </Card>
          <div className="grid gap-6">
            <Card>
              <CardContent>
                <VistaPrevia
                  urlPortada={barberia.urlPortada}
                  nombre={nombre ?? ''}
                  direccion={direccion ?? ''}
                />
              </CardContent>
            </Card>
            <Card>
              <CardContent>
                <Portada barberia={barberia} />
              </CardContent>
            </Card>
          </div>
          <Card className="lg:col-span-2">
            <CardContent>
              <SelectorUbicacion valor={ubicacion} alCambiar={setUbicacion} />
            </CardContent>
          </Card>
        </form>
      </Form>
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
    <Pagina titulo={t.titulo}>
      <div role="status" aria-label={textos.gestion.cargando} className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-72 w-full lg:col-span-2" />
      </div>
    </Pagina>
  );
}

export function GestionDatos() {
  const consulta = useBarberiaGestion();

  if (consulta.isPending) return <CargaBarberia />;
  if (consulta.isError) {
    return (
      <Pagina titulo={t.titulo}>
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
