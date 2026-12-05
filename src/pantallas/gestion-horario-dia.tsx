// /horarios/:dia (ADM-05, RN-10, RN-24, D-31, nodo 23:2025): un dia del horario general.
// PUT /barberias/:id/horarios reemplaza todo el horario, por eso se envian los demas dias tal cual y
// este dia solo si queda abierto (D-31). Al guardar vuelve a Horarios con las citas afectadas (RN-24,
// nodo 18:1424). `publicada` puede cambiar (D-07), por eso se vuelve a pedir la barberia.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router';

import { invalidarPanel } from '@/api/panel';
import { claveBarberia } from '@/api/barberias';
import type { CitaAfectada, DiaHorario, HorariosActualizados } from '@/api/contrato';
import { claveHorarios, guardarHorarioGeneral, useHorarios } from '@/api/horarios';
import { AvisoError } from '@/componentes/aviso-error';
import { AyudaInfo } from '@/componentes/ayuda-info';
import { avisarExito } from '@/componentes/avisos';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import { SelectorHora } from '@/componentes/selector-hora';
import { Card, CardContent } from '@/componentes/ui/card';
import { Switch } from '@/componentes/ui/switch';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import {
  DIAS,
  type Dia,
  diaDe,
  esquemaFormularioDia,
  type FormularioDiaRhf,
  horarioGeneral,
  marcarErroresDia,
  type ValoresDia,
  valoresDia,
} from '@/pantallas/gestion-horario-esquema';
import { CargaHorarios, ErrorHorarios } from '@/pantallas/gestion-horarios';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.editarDia;

type CampoHora = 'horaApertura' | 'horaCierre' | 'inicioPausa' | 'finPausa';

function CampoHoraDia({
  formulario,
  nombre,
  etiqueta,
}: {
  formulario: FormularioDiaRhf;
  nombre: CampoHora;
  etiqueta: string;
}) {
  return (
    <FormField
      control={formulario.control}
      name={nombre}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{etiqueta}</FormLabel>
          <FormControl>
            <SelectorHora
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              name={field.name}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function CampoInterruptor({
  formulario,
  nombre,
  etiqueta,
  ayuda,
}: {
  formulario: FormularioDiaRhf;
  nombre: 'abierto' | 'conPausa';
  etiqueta: string;
  ayuda: string;
}) {
  return (
    <FormField
      control={formulario.control}
      name={nombre}
      render={({ field: { value, onChange, ...campo } }) => (
        <FormItem className="flex flex-row items-center gap-3">
          <FormControl>
            <Switch {...campo} checked={value} onCheckedChange={onChange} />
          </FormControl>
          <FormLabel className="cursor-pointer">{etiqueta}</FormLabel>
          <AyudaInfo aria-label={textos.ayuda(etiqueta)}>{ayuda}</AyudaInfo>
        </FormItem>
      )}
    />
  );
}

function Seccion({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 border-t border-borde pt-4">{children}</div>;
}

// Los demas dias tal cual y este solo si queda abierto, en orden de diaSemana.
function horarioConDia(general: DiaHorario[], nuevo: DiaHorario | null, diaSemana: number) {
  const otros = general.filter((fila) => fila.diaSemana !== diaSemana);
  return (nuevo ? [...otros, nuevo] : otros).sort((a, b) => a.diaSemana - b.diaSemana);
}

export function FormularioDia({
  dia,
  horariosActuales,
  barberiaId,
  alGuardar = (horarios) => guardarHorarioGeneral(barberiaId, horarios),
  rutaVolver = '/horarios',
  revalidarBarberia = true,
  etiquetaAbierto = t.abierto,
  ayudaAbierto = t.ayudaAbierto,
  etiquetaFormulario = t.titulo(dia.nombre),
  referencia,
}: {
  dia: Dia;
  horariosActuales: DiaHorario[];
  barberiaId: string;
  alGuardar?: (horarios: DiaHorario[]) => Promise<HorariosActualizados>;
  rutaVolver?: string;
  revalidarBarberia?: boolean;
  etiquetaAbierto?: string;
  ayudaAbierto?: string;
  etiquetaFormulario?: string;
  referencia?: ReactNode;
}) {
  const clienteConsultas = useQueryClient();
  const navegar = useNavigate();
  // Al guardar se desbloquea la salida (sin "cambios sin guardar") y recien entonces se navega.
  const [guardado, setGuardado] = useState<CitaAfectada[] | null>(null);
  const valoresIniciales = valoresDia(
    horariosActuales.find((fila) => fila.diaSemana === dia.numero),
  );
  const formulario = useForm<ValoresDia>({
    resolver: zodResolver(esquemaFormularioDia),
    defaultValues: valoresIniciales,
  });
  const [abierto, conPausa] = useWatch({
    control: formulario.control,
    name: ['abierto', 'conPausa'],
  });

  const mutacion = useMutation({
    mutationFn: (horarios: DiaHorario[]) => alGuardar(horarios),
    onSuccess: async ({ citasAfectadas }) => {
      await Promise.all([
        clienteConsultas.invalidateQueries({ queryKey: claveHorarios(barberiaId) }),
        invalidarPanel(clienteConsultas, barberiaId),
        ...(revalidarBarberia
          ? [
              clienteConsultas.invalidateQueries({
                queryKey: claveBarberia(barberiaId),
                exact: true,
              }),
            ]
          : []),
      ]);
      avisarExito(textos.horarios.guardado(dia.nombre));
      setGuardado(citasAfectadas);
    },
  });

  useEffect(() => {
    if (guardado) {
      void navegar(rutaVolver, { state: { guardado: dia.nombre, citasAfectadas: guardado } });
    }
  }, [guardado, navegar, rutaVolver, dia.nombre]);

  const enviar = (valores: ValoresDia) => {
    const nuevo = valores.abierto ? diaDe(valores, dia.numero) : null;
    const horarios = horarioConDia(horariosActuales, nuevo, dia.numero);
    const indice = nuevo ? horarios.indexOf(nuevo) : -1;
    mutacion.mutate(horarios, {
      onError: (error) => marcarErroresDia(formulario, error, indice),
    });
  };
  const hayCambios = formulario.formState.isDirty && guardado === null;

  return (
    <>
      <Card>
        <CardContent>
          <Form {...formulario}>
            <form
              noValidate
              aria-label={etiquetaFormulario}
              className="grid gap-4"
              onSubmit={(evento) => void formulario.handleSubmit(enviar)(evento)}
            >
              {referencia}
              {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
              <CampoInterruptor
                formulario={formulario}
                nombre="abierto"
                etiqueta={etiquetaAbierto}
                ayuda={ayudaAbierto}
              />
              {abierto ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <CampoHoraDia
                      formulario={formulario}
                      nombre="horaApertura"
                      etiqueta={t.apertura}
                    />
                    <CampoHoraDia formulario={formulario} nombre="horaCierre" etiqueta={t.cierre} />
                  </div>
                  <Seccion>
                    <CampoInterruptor
                      formulario={formulario}
                      nombre="conPausa"
                      etiqueta={t.conPausa}
                      ayuda={t.ayudaPausa}
                    />
                    {conPausa ? (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <CampoHoraDia
                          formulario={formulario}
                          nombre="inicioPausa"
                          etiqueta={t.inicioPausa}
                        />
                        <CampoHoraDia
                          formulario={formulario}
                          nombre="finPausa"
                          etiqueta={t.finPausa}
                        />
                      </div>
                    ) : null}
                  </Seccion>
                </>
              ) : null}
            </form>
          </Form>
        </CardContent>
      </Card>
      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => formulario.reset(valoresIniciales)}
        alGuardar={() => void formulario.handleSubmit(enviar)()}
      />
    </>
  );
}

export function GestionHorarioDia() {
  const { dia: slug } = useParams();
  const dia = DIAS.find((otro) => otro.slug === slug);
  const consulta = useHorarios();
  const { barberiaId } = useBarberiaActiva();

  return (
    <Pagina
      titulo={dia ? t.titulo(dia.nombre) : textos.horarios.titulo}
      migas={[
        { texto: textos.panel.horarios, ruta: '/horarios' },
        { texto: dia?.nombre ?? textos.migas.dia },
      ]}
    >
      {!dia ? <AvisoError mensaje={t.noEncontrado} /> : null}
      {dia && consulta.isPending ? <CargaHorarios /> : null}
      {dia && consulta.isError ? (
        <ErrorHorarios error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {dia && consulta.data && barberiaId ? (
        <FormularioDia
          key={`${barberiaId}-${dia.slug}`}
          dia={dia}
          horariosActuales={horarioGeneral(consulta.data)}
          barberiaId={barberiaId}
        />
      ) : null}
    </Pagina>
  );
}
