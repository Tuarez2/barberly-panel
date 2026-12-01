// /gestion/servicios/:servicioId (ADM-02, ADM-14, RN-21, nodo 18:1233): PATCH
// /barberias/:id/servicios/:servicioId solo con lo que cambio, y desactivar o reactivar con `activo`
// (nunca se elimina). No hay GET de un servicio: sale del listado con inactivos (Hueco 3). `publicada`
// puede cambiar al desactivar o reactivar (D-07), por eso se vuelve a pedir la barberia.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router';

import { claveBarberia } from '@/api/barberias';
import type { ServicioGestion } from '@/api/contrato';
import {
  type CambiosServicio,
  claveServiciosGestion,
  editarServicio,
  useServiciosGestion,
} from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { Button } from '@/componentes/ui/button';
import {
  type EntradaFormularioServicio,
  esquemaFormularioServicio,
  marcarErroresApi,
  type SalidaFormularioServicio,
  valoresFormulario,
} from '@/pantallas/gestion-servicio-esquema';
import { FormularioServicio } from '@/pantallas/gestion-servicio-formulario';
import { CargaServicios, EncabezadoServicios, ErrorServicios } from '@/pantallas/gestion-servicios';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.formularioServicio;

type Aviso = { tipo: 'exito' | 'error'; mensaje: string } | null;

// Las etiquetas son un conjunto: el orden no cuenta como cambio.
function mismasEtiquetas(a: readonly string[], b: readonly string[]): boolean {
  const conjunto = new Set(a);
  return conjunto.size === new Set(b).size && b.every((codigo) => conjunto.has(codigo));
}

// Solo lo que cambio: PATCH exige al menos un dato y asi no se reenvia el nombre propio.
function cambiosDe(servicio: ServicioGestion, datos: SalidaFormularioServicio): CambiosServicio {
  const cambios: CambiosServicio = {};
  if (datos.nombre !== servicio.nombre) cambios.nombre = datos.nombre;
  // La API borra la descripcion con ''.
  if (datos.descripcion !== servicio.descripcion) cambios.descripcion = datos.descripcion ?? '';
  if (datos.precio !== servicio.precio) cambios.precio = datos.precio;
  if (datos.duracionMinutos !== servicio.duracionMinutos) {
    cambios.duracionMinutos = datos.duracionMinutos;
  }
  if (!mismasEtiquetas(datos.etiquetasEstilo, servicio.etiquetasEstilo)) {
    cambios.etiquetasEstilo = datos.etiquetasEstilo;
  }
  return cambios;
}

function useActualizarServicio(barberiaId: string) {
  const clienteConsultas = useQueryClient();
  return async (editado: ServicioGestion, cambioActivo: boolean) => {
    clienteConsultas.setQueryData<ServicioGestion[]>(
      claveServiciosGestion(barberiaId),
      (actuales) => actuales?.map((servicio) => (servicio.id === editado.id ? editado : servicio)),
    );
    if (cambioActivo) {
      await clienteConsultas.invalidateQueries({
        queryKey: claveBarberia(barberiaId),
        exact: true,
      });
    }
  };
}

function EstadoServicio({
  servicio,
  barberiaId,
  alCambiar,
}: {
  servicio: ServicioGestion;
  barberiaId: string;
  alCambiar: (aviso: Aviso) => void;
}) {
  const actualizar = useActualizarServicio(barberiaId);
  const mutacion = useMutation({
    mutationFn: (activo: boolean) => editarServicio(barberiaId, servicio.id, { activo }),
    onSuccess: async (editado) => {
      await actualizar(editado, true);
      alCambiar({ tipo: 'exito', mensaje: editado.activo ? t.reactivado : t.desactivado });
    },
    onError: (error) => alCambiar({ tipo: 'error', mensaje: mensajeDeError(error) }),
  });
  const { activo } = servicio;

  return (
    <section
      aria-label={activo ? t.activo : t.inactivo}
      className="flex flex-wrap items-center justify-between gap-4 rounded-tarjeta border border-borde bg-superficie px-5 py-4"
    >
      <div>
        <p className={cn(tipografia.cuerpoFuerte, activo ? 'text-exito' : 'text-aviso')}>
          {activo ? t.activo : t.inactivo}
        </p>
        <p className={cn(tipografia.textoChico, 'mt-1 text-texto-secundario')}>
          {activo ? `${t.activoMensaje} ${t.ayudaDesactivar}` : t.inactivoMensaje}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={mutacion.isPending}
        aria-busy={mutacion.isPending}
        onClick={() => {
          alCambiar(null);
          mutacion.mutate(!activo);
        }}
      >
        {activo
          ? mutacion.isPending
            ? t.desactivando
            : t.desactivar
          : mutacion.isPending
            ? t.reactivando
            : t.reactivar}
      </Button>
    </section>
  );
}

function EdicionServicio({
  servicio,
  barberiaId,
}: {
  servicio: ServicioGestion;
  barberiaId: string;
}) {
  const [aviso, setAviso] = useState<Aviso>(null);
  const actualizar = useActualizarServicio(barberiaId);
  const formulario = useForm<EntradaFormularioServicio, unknown, SalidaFormularioServicio>({
    resolver: zodResolver(esquemaFormularioServicio),
    defaultValues: valoresFormulario(servicio),
  });

  const mutacion = useMutation({
    mutationFn: (cambios: CambiosServicio) => editarServicio(barberiaId, servicio.id, cambios),
    onSuccess: async (editado) => {
      await actualizar(editado, false);
      formulario.reset(valoresFormulario(editado));
      setAviso({ tipo: 'exito', mensaje: t.guardado });
    },
    onError: (error) => {
      marcarErroresApi(formulario, error);
      setAviso({ tipo: 'error', mensaje: mensajeDeError(error) });
    },
  });

  const enviar = (datos: SalidaFormularioServicio) => {
    const cambios = cambiosDe(servicio, datos);
    if (Object.keys(cambios).length === 0) {
      // Nada que enviar: se muestra el valor como lo guarda la API (p. ej. "25" → "25.00").
      formulario.reset(valoresFormulario(servicio));
      setAviso({ tipo: 'exito', mensaje: t.guardado });
      return;
    }
    setAviso(null);
    mutacion.mutate(cambios);
  };

  return (
    <div className="grid gap-6">
      <EstadoServicio servicio={servicio} barberiaId={barberiaId} alCambiar={setAviso} />
      <div className="rounded-tarjeta border border-borde bg-superficie p-6">
        <FormularioServicio
          formulario={formulario}
          etiqueta={t.tituloEditar}
          alEnviar={enviar}
          ocupado={mutacion.isPending}
          textoEnviar={t.guardar}
          textoEnviando={t.guardando}
          avisos={
            <>
              {aviso?.tipo === 'error' ? <AvisoError mensaje={aviso.mensaje} /> : null}
              {aviso?.tipo === 'exito' ? <AvisoExito mensaje={aviso.mensaje} /> : null}
            </>
          }
        />
      </div>
    </div>
  );
}

export function GestionServicioEditar() {
  const { servicioId } = useParams();
  const consulta = useServiciosGestion();
  const servicio = consulta.data?.find((elemento) => elemento.id === servicioId);
  const { barberiaId } = useBarberiaActiva();

  return (
    <div className="grid gap-6">
      <EncabezadoServicios
        volverA="/gestion/servicios"
        textoVolver={textos.servicios.volver}
        titulo={t.tituloEditar}
        subtitulo={t.subtituloEditar}
      />
      {consulta.isPending ? <CargaServicios /> : null}
      {consulta.isError ? (
        <ErrorServicios error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {consulta.data && !servicio ? <AvisoError mensaje={t.noEncontrado} /> : null}
      {servicio && barberiaId ? (
        <EdicionServicio
          key={`${barberiaId}-${servicio.id}`}
          servicio={servicio}
          barberiaId={barberiaId}
        />
      ) : null}
    </div>
  );
}
