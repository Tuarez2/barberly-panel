// /servicios/:servicioId (ADM-02, ADM-14, RN-21, nodo 18:1233): PATCH
// /barberias/:id/servicios/:servicioId solo con lo que cambio, y desactivar o reactivar con `activo`
// (nunca se elimina). No hay GET de un servicio: sale del listado con inactivos (Hueco 3). `publicada`
// puede cambiar al desactivar o reactivar (D-07), por eso se vuelve a pedir la barberia.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useParams } from 'react-router';

import { invalidarPanel } from '@/api/panel';
import { claveBarberia } from '@/api/barberias';
import { invalidarAgendaYDisponibilidad } from '@/api/citas';
import type { ServicioGestion } from '@/api/contrato';
import {
  type CambiosServicio,
  claveServiciosGestion,
  editarServicio,
  useServiciosGestion,
} from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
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
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { Switch } from '@/componentes/ui/switch';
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
  if (datos.sinAnticipo !== servicio.sinAnticipo) {
    cambios.sinAnticipo = datos.sinAnticipo;
  }
  return cambios;
}

function useActualizarServicio(barberiaId: string) {
  const clienteConsultas = useQueryClient();
  return async (
    editado: ServicioGestion,
    {
      cambioBarberia,
      cambioPanel = cambioBarberia,
      cambioAgenda = false,
    }: {
      cambioBarberia: boolean;
      cambioPanel?: boolean;
      cambioAgenda?: boolean;
    },
  ) => {
    clienteConsultas.setQueryData<ServicioGestion[]>(
      claveServiciosGestion(barberiaId),
      (actuales) => actuales?.map((servicio) => (servicio.id === editado.id ? editado : servicio)),
    );
    const tareas: Promise<unknown>[] = [];
    if (cambioBarberia) {
      tareas.push(
        clienteConsultas.invalidateQueries({ queryKey: claveBarberia(barberiaId), exact: true }),
      );
      if (cambioPanel) tareas.push(invalidarPanel(clienteConsultas, barberiaId));
    }
    if (cambioAgenda) {
      tareas.push(
        invalidarAgendaYDisponibilidad(clienteConsultas, barberiaId),
        clienteConsultas.invalidateQueries({ queryKey: ['barberias', barberiaId, 'citas'] }),
      );
    }
    if (tareas.length > 0) await Promise.all(tareas);
  };
}

const ID_FORMULARIO = 'formulario-servicio-editar';

// Activar o desactivar (RN-21): el switch guarda al instante; desactivar pide confirmar y dice el
// impacto (la API no devuelve citas futuras del servicio, asi que el texto es el general).
function EstadoServicio({
  servicio,
  barberiaId,
  alError,
}: {
  servicio: ServicioGestion;
  barberiaId: string;
  alError: (mensaje: string | null) => void;
}) {
  const actualizar = useActualizarServicio(barberiaId);
  const [confirmar, setConfirmar] = useState(false);
  const mutacion = useMutation({
    mutationFn: (activo: boolean) => editarServicio(barberiaId, servicio.id, { activo }),
    onSuccess: async (editado) => {
      await actualizar(editado, { cambioBarberia: true, cambioAgenda: true });
      avisarExito(editado.activo ? t.reactivado : t.desactivado);
    },
    onError: (error) => alError(mensajeDeError(error)),
  });
  const { activo } = servicio;

  return (
    <div className="flex items-center gap-3">
      <Badge variant={activo ? 'exito' : 'neutra'}>
        {activo ? textos.servicios.activo : textos.servicios.inactivo}
      </Badge>
      <Switch
        checked={activo}
        disabled={mutacion.isPending}
        aria-label={t.activo}
        onCheckedChange={(valor) => {
          alError(null);
          if (valor) mutacion.mutate(true);
          else setConfirmar(true);
        }}
      />
      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.desactivarTitulo}</AlertDialogTitle>
            <AlertDialogDescription>{t.desactivarImpacto}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{textos.guardado.cancelar}</AlertDialogCancel>
            <AlertDialogAction onClick={() => mutacion.mutate(false)}>
              {t.desactivar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EdicionServicio({
  servicio,
  barberiaId,
}: {
  servicio: ServicioGestion;
  barberiaId: string;
}) {
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const actualizar = useActualizarServicio(barberiaId);
  const formulario = useForm<EntradaFormularioServicio, unknown, SalidaFormularioServicio>({
    resolver: zodResolver(esquemaFormularioServicio),
    defaultValues: valoresFormulario(servicio),
  });

  const mutacion = useMutation({
    mutationFn: (cambios: CambiosServicio) => editarServicio(barberiaId, servicio.id, cambios),
    onSuccess: async (editado, cambios) => {
      await actualizar(editado, {
        cambioBarberia: cambios.sinAnticipo !== undefined,
        cambioPanel: false,
        cambioAgenda: cambios.nombre !== undefined || cambios.duracionMinutos !== undefined,
      });
      formulario.reset(valoresFormulario(editado));
      avisarExito(t.guardado);
    },
    onError: (error) => {
      marcarErroresApi(formulario, error);
      setErrorGeneral(mensajeDeError(error));
    },
  });

  const enviar = (datos: SalidaFormularioServicio) => {
    const cambios = cambiosDe(servicio, datos);
    setErrorGeneral(null);
    if (Object.keys(cambios).length === 0) {
      // Nada que enviar: se muestra el valor como lo guarda la API (p. ej. "25" → "25.00").
      formulario.reset(valoresFormulario(servicio));
      avisarExito(t.guardado);
      return;
    }
    mutacion.mutate(cambios);
  };
  const hayCambios = formulario.formState.isDirty;

  return (
    <Pagina
      titulo={t.tituloEditar}
      migas={[{ texto: textos.panel.servicios, ruta: '/servicios' }, { texto: servicio.nombre }]}
      acciones={
        <>
          <EstadoServicio servicio={servicio} barberiaId={barberiaId} alError={setErrorGeneral} />
          <Button
            type="submit"
            form={ID_FORMULARIO}
            disabled={!hayCambios || mutacion.isPending}
            aria-busy={mutacion.isPending}
          >
            {mutacion.isPending ? textos.guardado.guardando : textos.guardado.guardar}
          </Button>
        </>
      }
    >
      <Card>
        <CardContent>
          <FormularioServicio
            id={ID_FORMULARIO}
            formulario={formulario}
            etiqueta={t.tituloEditar}
            alEnviar={enviar}
            barberiaId={barberiaId}
            avisos={errorGeneral ? <AvisoError mensaje={errorGeneral} /> : null}
            mostrarSinAnticipo
          />
        </CardContent>
      </Card>
      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => formulario.reset(valoresFormulario(servicio))}
        alGuardar={() => void formulario.handleSubmit(enviar)()}
      />
    </Pagina>
  );
}

export function GestionServicioEditar() {
  const { servicioId } = useParams();
  const consulta = useServiciosGestion();
  const servicio = consulta.data?.find((elemento) => elemento.id === servicioId);
  const { barberiaId } = useBarberiaActiva();

  if (consulta.isPending) {
    return (
      <Pagina titulo={t.tituloEditar}>
        <div role="status" aria-label={textos.servicios.cargando} className="grid gap-4">
          <Skeleton className="h-64 w-full" />
        </div>
      </Pagina>
    );
  }
  if (consulta.isError) {
    return (
      <Pagina titulo={t.tituloEditar}>
        <EstadoError
          mensaje={`${textos.servicios.errorCarga} ${mensajeDeError(consulta.error)}`}
          textoReintentar={textos.servicios.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      </Pagina>
    );
  }
  if (!servicio || !barberiaId) {
    return (
      <Pagina titulo={t.tituloEditar}>
        <AvisoError mensaje={t.noEncontrado} />
      </Pagina>
    );
  }
  return (
    <EdicionServicio
      key={`${barberiaId}-${servicio.id}`}
      servicio={servicio}
      barberiaId={barberiaId}
    />
  );
}
