// /servicios/nuevo (ADM-02, nodo 23:2107): POST /barberias/:id/servicios. Al crearlo avisa y vuelve a
// Servicios; `publicada` puede cambiar (D-07), por eso se vuelve a pedir la barberia.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { invalidarPanel } from '@/api/panel';
import { claveBarberia } from '@/api/barberias';
import { claveServiciosGestion, crearServicio } from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import {
  type EntradaFormularioServicio,
  esquemaFormularioServicio,
  marcarErroresApi,
  type SalidaFormularioServicio,
  valoresFormulario,
} from '@/pantallas/gestion-servicio-esquema';
import { FormularioServicio } from '@/pantallas/gestion-servicio-formulario';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.formularioServicio;

interface Envio {
  id: string;
  datos: SalidaFormularioServicio;
}

const ID_FORMULARIO = 'formulario-servicio-nuevo';

export function GestionServicioNuevo() {
  const { barberiaId } = useBarberiaActiva();
  const clienteConsultas = useQueryClient();
  const navegar = useNavigate();
  // Al crear se desbloquea la salida (sin "cambios sin guardar") y recien entonces se navega.
  const [creado, setCreado] = useState(false);
  const formulario = useForm<EntradaFormularioServicio, unknown, SalidaFormularioServicio>({
    resolver: zodResolver(esquemaFormularioServicio),
    defaultValues: valoresFormulario(),
  });

  const mutacion = useMutation({
    // La descripcion vacia sale null del esquema; en POST se omite (sinAnticipo solo es de PATCH).
    mutationFn: ({
      id,
      datos: { nombre, descripcion, precio, duracionMinutos, etiquetasEstilo },
    }: Envio) =>
      crearServicio(id, {
        nombre,
        precio,
        duracionMinutos,
        etiquetasEstilo,
        ...(descripcion === null ? {} : { descripcion }),
      }),
    onSuccess: async (nuevo, { id }) => {
      await Promise.all([
        clienteConsultas.invalidateQueries({ queryKey: claveServiciosGestion(id) }),
        clienteConsultas.invalidateQueries({ queryKey: claveBarberia(id), exact: true }),
        invalidarPanel(clienteConsultas, id),
      ]);
      avisarExito(textos.servicios.creado(nuevo.nombre));
      setCreado(true);
    },
    onError: (error) => marcarErroresApi(formulario, error),
  });

  useEffect(() => {
    if (creado) void navegar('/servicios');
  }, [creado, navegar]);

  // Sin barberia activa no hay a donde enviar (ConBarberiaActiva lo evita).
  const enviar = (datos: SalidaFormularioServicio) => {
    if (barberiaId) mutacion.mutate({ id: barberiaId, datos });
  };
  const hayCambios = formulario.formState.isDirty && !creado;

  return (
    <Pagina
      titulo={t.tituloNuevo}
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
      <Card>
        <CardContent>
          <FormularioServicio
            id={ID_FORMULARIO}
            formulario={formulario}
            etiqueta={t.tituloNuevo}
            alEnviar={enviar}
            barberiaId={barberiaId}
            avisos={
              mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null
            }
          />
        </CardContent>
      </Card>
      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => formulario.reset(valoresFormulario())}
        alGuardar={() => void formulario.handleSubmit(enviar)()}
      />
    </Pagina>
  );
}
