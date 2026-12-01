// /gestion/servicios/nuevo (ADM-02, nodo 23:2107): POST /barberias/:id/servicios. Al crearlo vuelve a
// Servicios; `publicada` puede cambiar (D-07), por eso se vuelve a pedir la barberia.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { claveBarberia } from '@/api/barberias';
import type { ServicioGestion } from '@/api/contrato';
import { claveServiciosGestion, crearServicio } from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import {
  type EntradaFormularioServicio,
  esquemaFormularioServicio,
  marcarErroresApi,
  type SalidaFormularioServicio,
  valoresFormulario,
} from '@/pantallas/gestion-servicio-esquema';
import { FormularioServicio } from '@/pantallas/gestion-servicio-formulario';
import { EncabezadoServicios } from '@/pantallas/gestion-servicios';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.formularioServicio;

export function GestionServicioNuevo() {
  const { barberiaId } = useBarberiaActiva();
  const id = barberiaId ?? '';
  const clienteConsultas = useQueryClient();
  const navegar = useNavigate();
  const formulario = useForm<EntradaFormularioServicio, unknown, SalidaFormularioServicio>({
    resolver: zodResolver(esquemaFormularioServicio),
    defaultValues: valoresFormulario(),
  });

  const mutacion = useMutation({
    // La descripcion vacia sale null del esquema; en POST se omite.
    mutationFn: ({ descripcion, ...datos }: SalidaFormularioServicio) =>
      crearServicio(id, descripcion === null ? datos : { ...datos, descripcion }),
    onSuccess: async (creado) => {
      clienteConsultas.setQueryData<ServicioGestion[]>(claveServiciosGestion(id), (actuales) =>
        actuales ? [...actuales, creado] : actuales,
      );
      await Promise.all([
        clienteConsultas.invalidateQueries({ queryKey: claveServiciosGestion(id) }),
        clienteConsultas.invalidateQueries({ queryKey: claveBarberia(id), exact: true }),
      ]);
      await navegar('/gestion/servicios', { state: { creado: creado.nombre } });
    },
    onError: (error) => marcarErroresApi(formulario, error),
  });

  return (
    <div className="grid gap-6">
      <EncabezadoServicios
        volverA="/gestion/servicios"
        textoVolver={textos.servicios.volver}
        titulo={t.tituloNuevo}
        subtitulo={t.subtituloNuevo}
      />
      <div className="rounded-tarjeta border border-borde bg-superficie p-6">
        <FormularioServicio
          formulario={formulario}
          etiqueta={t.tituloNuevo}
          alEnviar={(datos) => mutacion.mutate(datos)}
          ocupado={mutacion.isPending}
          textoEnviar={t.crear}
          textoEnviando={t.creando}
          avisos={mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
        />
      </div>
    </div>
  );
}
