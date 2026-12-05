// /gestion/datos (ADM-01, nodo 17:1333): nombre, descripcion, direccion y telefono con las reglas de
// POST /barberias (PATCH /barberias/:id) y la portada (PUT y DELETE /barberias/:id/portada). El panel
// valida antes de enviar; la API valida de nuevo, tambien el contenido de la imagen.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ImageOff, ImageUp, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';

import {
  claveBarberia,
  editarBarberia,
  portadaValida,
  quitarPortada,
  subirPortada,
} from '@/api/barberias';
import { ErrorApi } from '@/api/cliente';
import { type DetalleBarberia, esquemaRegistroBarberia } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoTexto } from '@/componentes/campo-texto';
import { Button } from '@/componentes/ui/button';
import { SelectorUbicacion, type Ubicacion } from '@/componentes/selector-ubicacion';
import { Form } from '@/componentes/ui/form';
import { CargaGestion, ErrorGestion } from '@/pantallas/gestion';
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

type Aviso = { tipo: 'exito' | 'error'; mensaje: string } | null;

function mensajePortada(error: unknown): string {
  return error instanceof ErrorApi && error.codigo === 'DATOS_INVALIDOS'
    ? t.portadaInvalida
    : mensajeDeError(error);
}

function Portada({ barberia }: { barberia: DetalleBarberia }) {
  const clienteConsultas = useQueryClient();
  const entrada = useRef<HTMLInputElement>(null);
  const [aviso, setAviso] = useState<Aviso>(null);

  const actualizar = (urlPortada: string | null) =>
    clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberia.id), (actual) =>
      actual ? { ...actual, urlPortada } : actual,
    );

  const subida = useMutation({
    mutationFn: (imagen: File) => subirPortada(barberia.id, imagen),
    onSuccess: ({ urlPortada }) => {
      actualizar(urlPortada);
      setAviso({ tipo: 'exito', mensaje: t.portadaSubida });
    },
    onError: (error) => setAviso({ tipo: 'error', mensaje: mensajePortada(error) }),
  });

  const quitada = useMutation({
    mutationFn: () => quitarPortada(barberia.id),
    onSuccess: () => {
      actualizar(null);
      setAviso({ tipo: 'exito', mensaje: t.portadaQuitada });
    },
    onError: (error) => setAviso({ tipo: 'error', mensaje: mensajeDeError(error) }),
  });

  const ocupada = subida.isPending || quitada.isPending;

  const elegir = (archivo: File | undefined) => {
    if (!archivo) return;
    if (!portadaValida(archivo)) {
      setAviso({ tipo: 'error', mensaje: t.portadaInvalida });
      return;
    }
    setAviso(null);
    subida.mutate(archivo);
  };

  return (
    <section aria-labelledby="titulo-portada" className="grid gap-3">
      <h2 id="titulo-portada" className={cn(tipografia.subtitulo, 'text-tinta')}>
        {t.portada}
      </h2>
      {barberia.urlPortada ? (
        <img
          src={barberia.urlPortada}
          alt={t.altPortada(barberia.nombre)}
          className="aspect-[3/1] w-full rounded-tarjeta border border-borde object-cover"
        />
      ) : (
        <div className="flex aspect-[3/1] w-full flex-col items-center justify-center gap-2 rounded-tarjeta border border-dashed border-borde bg-superficie text-texto-secundario">
          <ImageOff aria-hidden="true" strokeWidth={1.75} className="size-8" />
          <p className={tipografia.textoChico}>{t.sinPortada}</p>
        </div>
      )}
      {aviso?.tipo === 'error' ? <AvisoError mensaje={aviso.mensaje} /> : null}
      {aviso?.tipo === 'exito' ? <AvisoExito mensaje={aviso.mensaje} /> : null}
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
              setAviso(null);
              quitada.mutate();
            }}
          >
            <Trash2 aria-hidden="true" strokeWidth={1.75} />
            {quitada.isPending ? t.quitandoPortada : t.quitarPortada}
          </Button>
        ) : null}
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.ayudaPortada}</p>
      </div>
    </section>
  );
}

function FormularioDatos({ barberia }: { barberia: DetalleBarberia }) {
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
      setUbicacion(ubicacionDe({ latitud, longitud }));
      formulario.reset({ nombre, descripcion: descripcion ?? '', direccion, telefono });
      // El nombre tambien sale en GET /usuarios/yo (menu y Elegir barberia); si falla, el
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

  return (
    <Form {...formulario}>
      <form
        noValidate
        aria-label={t.titulo}
        className="grid gap-4"
        onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
      >
        {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
        {mutacion.isSuccess ? <AvisoExito mensaje={t.guardado} /> : null}
        <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />
        <CampoAreaTexto
          control={formulario.control}
          nombre="descripcion"
          etiqueta={t.descripcion}
          ayuda={t.ayudaDescripcion}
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
        <SelectorUbicacion valor={ubicacion} alCambiar={setUbicacion} />
        <div>
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.guardando : t.guardar}
          </Button>
        </div>
      </form>
    </Form>
  );
}

export function GestionDatos() {
  const consulta = useBarberiaGestion();

  return (
    <div className="grid gap-6">
      <div>
        <Link
          to="/gestion"
          className={cn(
            tipografia.textoChico,
            'inline-flex items-center gap-1 font-semibold text-texto-primario hover:underline',
          )}
        >
          <ChevronLeft aria-hidden="true" strokeWidth={1.75} className="size-4" />
          {textos.gestion.volver}
        </Link>
        <h1 className={cn(tipografia.tituloGrande, 'mt-3 text-tinta')}>{t.titulo}</h1>
        <p className={cn(tipografia.cuerpo, 'mt-1 text-texto-secundario')}>{t.subtitulo}</p>
      </div>
      {consulta.isPending ? <CargaGestion /> : null}
      {consulta.isError ? (
        <ErrorGestion error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {consulta.data ? (
        <div className="grid gap-8 rounded-tarjeta border border-borde bg-superficie p-6">
          <Portada key={consulta.data.id} barberia={consulta.data} />
          <div aria-hidden="true" className="h-px bg-borde" />
          <FormularioDatos key={consulta.data.id} barberia={consulta.data} />
        </div>
      ) : null}
    </div>
  );
}
