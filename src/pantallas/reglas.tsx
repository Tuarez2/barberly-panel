// /reglas (ADM-10, ADM-15, D-61 a D-65, RN-PNL-A; nodos 18:1450 y 19:1459): reglas de reserva con
// selectores en palabras, maxCitasActivas con −/+, resumen en vivo y bloque de anticipo con el
// interruptor bloqueado mientras los pagos en linea no esten disponibles. D-80: modo de los bloqueos
// del equipo (Avisarme o Pedir mi aprobación).
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { claveBarberia, editarReglas, sonReglasCompletas } from '@/api/barberias';
import {
  type DetalleBarberia,
  type EntradaEdicionReglas,
  MODOS_BLOQUEOS,
  type ReglasBarberia,
  type ServicioGestion,
} from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { claveServiciosGestion, useServiciosGestion } from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { AyudaInfo } from '@/componentes/ayuda-info';
import { CampoNumero } from '@/componentes/campo-numero';
import { EstadoError } from '@/componentes/estado-error';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/componentes/ui/select';
import { Skeleton } from '@/componentes/ui/skeleton';
import { AvisoPausaDevoluciones } from './devoluciones';
import { CuentaDePagos } from './cuenta-pagos';
import { BloqueAnticipo, TarjetaVistaPreviaAnticipo } from '@/pantallas/reglas-anticipo';
import {
  cambiosReglasDe,
  construirResumenReglas,
  esquemaFormularioReglas,
  formatearPlazoDias,
  formatearPlazoMinutos,
  marcarErroresReglasApi,
  MAX_CITAS_MAX,
  MAX_CITAS_MIN,
  OPCIONES_ANTICIPACION_MAX,
  OPCIONES_ANTICIPACION_MIN,
  OPCIONES_CANCELACION,
  opcionesConValorGuardado,
  valoresFormularioReglas,
  type EntradaFormularioReglas,
  type FormularioReglasRhf,
  type SalidaFormularioReglas,
} from '@/pantallas/reglas-esquema';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.reglas;
const ID_FORMULARIO = 'formulario-reglas';

function TarjetaResumenEnVivo({ formulario }: { formulario: FormularioReglasRhf }) {
  const minutosMinAnticipacion = useWatch({
    control: formulario.control,
    name: 'minutosMinAnticipacion',
  });
  const diasMaxAnticipacion = useWatch({
    control: formulario.control,
    name: 'diasMaxAnticipacion',
  });
  const maxCitasActivas = useWatch({ control: formulario.control, name: 'maxCitasActivas' });
  const minutosMinCancelacion = useWatch({
    control: formulario.control,
    name: 'minutosMinCancelacion',
  });

  const resumen = construirResumenReglas({
    minutosMinAnticipacion,
    diasMaxAnticipacion,
    maxCitasActivas,
    minutosMinCancelacion,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className={cn(tipografia.titulo, 'text-tinta')}>{t.resumenTitulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p aria-live="polite" className={cn(tipografia.cuerpo, 'text-tinta')}>
          {resumen}
        </p>
        <div
          role="note"
          className="flex items-start gap-2.5 rounded-chico border border-borde bg-fondo p-3"
        >
          <Info
            aria-hidden="true"
            strokeWidth={1.75}
            className="mt-0.5 size-4 shrink-0 text-texto-secundario"
          />
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {t.avisoHaciaAdelante}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

interface PropsFormulario {
  barberiaId: string;
  reglas: ReglasBarberia;
  servicios: readonly ServicioGestion[];
}

function FormularioReglas({ barberiaId, reglas, servicios }: PropsFormulario) {
  const clienteConsultas = useQueryClient();
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const formulario = useForm<EntradaFormularioReglas, unknown, SalidaFormularioReglas>({
    resolver: zodResolver(esquemaFormularioReglas),
    defaultValues: valoresFormularioReglas(reglas),
  });

  const cancelacionActual = useWatch({
    control: formulario.control,
    name: 'minutosMinCancelacion',
  });

  const opcionesCancelacion = opcionesConValorGuardado(
    OPCIONES_CANCELACION,
    reglas.minutosMinCancelacion,
    formatearPlazoMinutos,
  );
  const opcionesAnticipacionMin = opcionesConValorGuardado(
    OPCIONES_ANTICIPACION_MIN,
    reglas.minutosMinAnticipacion,
    formatearPlazoMinutos,
  );
  const opcionesAnticipacionMax = opcionesConValorGuardado(
    OPCIONES_ANTICIPACION_MAX,
    reglas.diasMaxAnticipacion,
    formatearPlazoDias,
  );

  const mutacion = useMutation({
    mutationFn: (cambios: EntradaEdicionReglas) => editarReglas(barberiaId, cambios),
    onSuccess: async (actualizadas, cambios) => {
      clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberiaId), (actual) =>
        actual ? { ...actual, reglas: actualizadas } : actual,
      );
      if (cambios.serviciosSinAnticipo !== undefined) {
        await clienteConsultas.invalidateQueries({
          queryKey: claveServiciosGestion(barberiaId),
        });
      }
      formulario.reset(valoresFormularioReglas(actualizadas));
      avisarExito(t.guardado);
    },
    onError: (error) => {
      marcarErroresReglasApi(formulario, error);
      setErrorGeneral(mensajeDeError(error));
    },
  });

  const enviar = (datos: SalidaFormularioReglas) => {
    setErrorGeneral(null);
    const cambios = cambiosReglasDe(reglas, datos);
    if (Object.keys(cambios).length === 0) {
      formulario.reset(valoresFormularioReglas(reglas));
      avisarExito(t.guardado);
      return;
    }
    mutacion.mutate(cambios);
  };

  const hayCambios = formulario.formState.isDirty;

  return (
    <Pagina titulo={t.titulo}>
      <Form {...formulario}>
        <form
          id={ID_FORMULARIO}
          noValidate
          aria-label={t.titulo}
          onSubmit={(evento) => void formulario.handleSubmit(enviar)(evento)}
          className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start"
        >
          <div className="grid gap-6">
            {errorGeneral ? <AvisoError mensaje={errorGeneral} /> : null}

            <Card>
              <CardHeader>
                <CardTitle className={cn(tipografia.titulo, 'text-tinta')}>
                  {t.seccionReservas}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={formulario.control}
                  name="minutosMinCancelacion"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-1">
                        <FormLabel>{t.cancelacion}</FormLabel>
                        <AyudaInfo aria-label={textos.ayuda(t.cancelacion)}>
                          {t.ayudaCancelacion(
                            cancelacionActual > 0 ? formatearPlazoMinutos(cancelacionActual) : null,
                          )}
                        </AyudaInfo>
                      </div>
                      <Select
                        value={String(field.value)}
                        onValueChange={(valor) => field.onChange(Number(valor))}
                      >
                        <FormControl>
                          <SelectTrigger onBlur={field.onBlur}>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {opcionesCancelacion.map((opcion) => (
                            <SelectItem key={opcion.valor} value={String(opcion.valor)}>
                              {opcion.etiqueta}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={formulario.control}
                  name="minutosMinAnticipacion"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-1">
                        <FormLabel>{t.anticipacionMinima}</FormLabel>
                        <AyudaInfo aria-label={textos.ayuda(t.anticipacionMinima)}>
                          {t.ayudaAnticipacionMinima}
                        </AyudaInfo>
                      </div>
                      <Select
                        value={String(field.value)}
                        onValueChange={(valor) => field.onChange(Number(valor))}
                      >
                        <FormControl>
                          <SelectTrigger onBlur={field.onBlur}>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {opcionesAnticipacionMin.map((opcion) => (
                            <SelectItem key={opcion.valor} value={String(opcion.valor)}>
                              {opcion.etiqueta}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={formulario.control}
                  name="diasMaxAnticipacion"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-1">
                        <FormLabel>{t.anticipacionMaxima}</FormLabel>
                        <AyudaInfo aria-label={textos.ayuda(t.anticipacionMaxima)}>
                          {t.ayudaAnticipacionMaxima}
                        </AyudaInfo>
                      </div>
                      <Select
                        value={String(field.value)}
                        onValueChange={(valor) => field.onChange(Number(valor))}
                      >
                        <FormControl>
                          <SelectTrigger onBlur={field.onBlur}>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {opcionesAnticipacionMax.map((opcion) => (
                            <SelectItem key={opcion.valor} value={String(opcion.valor)}>
                              {opcion.etiqueta}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={formulario.control}
                  name="maxCitasActivas"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-1">
                        <FormLabel>{t.maxCitasActivas}</FormLabel>
                        <AyudaInfo aria-label={textos.ayuda(t.maxCitasActivas)}>
                          {t.ayudaMaxCitasActivas}
                        </AyudaInfo>
                      </div>
                      <FormControl>
                        <CampoNumero
                          value={field.value}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          name={field.name}
                          min={MAX_CITAS_MIN}
                          max={MAX_CITAS_MAX}
                          paso={1}
                          unidad={t.unidadCitas}
                          etiquetaMenos={t.menosCitas}
                          etiquetaMas={t.masCitas}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className={cn(tipografia.titulo, 'text-tinta')}>
                  {t.seccionBloqueos}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <FormField
                  control={formulario.control}
                  name="modoBloqueos"
                  render={({ field }) => (
                    <FormItem className="sm:max-w-sm">
                      <div className="flex items-center gap-1">
                        <FormLabel>{t.modoBloqueos}</FormLabel>
                        <AyudaInfo aria-label={textos.ayuda(t.modoBloqueos)}>
                          {t.ayudaModoBloqueos}
                        </AyudaInfo>
                      </div>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger onBlur={field.onBlur}>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {MODOS_BLOQUEOS.map((modo) => (
                            <SelectItem key={modo} value={modo}>
                              {t.opcionesModoBloqueos[modo]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.notaModoBloqueos}
                </p>
              </CardContent>
            </Card>

            <CuentaDePagos key={barberiaId} barberiaId={barberiaId} />
            <AvisoPausaDevoluciones barberiaId={barberiaId} />
            {reglas.porcentajeAnticipo !== null &&
            (reglas.porcentajeAnticipo < 10 || reglas.porcentajeAnticipo > 50) ? (
              <AvisoError mensaje={t.porcentajeAnterior} />
            ) : null}
            <BloqueAnticipo
              formulario={formulario}
              anticipoDisponible={reglas.anticipoDisponible}
              servicios={servicios}
            />
          </div>

          <aside className="grid gap-6 lg:sticky lg:top-6">
            <TarjetaResumenEnVivo formulario={formulario} />
            <TarjetaVistaPreviaAnticipo formulario={formulario} servicios={servicios} />
          </aside>
        </form>
      </Form>

      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => {
          setErrorGeneral(null);
          formulario.reset(valoresFormularioReglas(reglas));
        }}
        alGuardar={() => void formulario.handleSubmit(enviar)()}
      />
    </Pagina>
  );
}

export function Reglas() {
  const barberia = useBarberiaGestion();
  const servicios = useServiciosGestion();

  if (barberia.isPending || servicios.isPending) {
    return (
      <Pagina titulo={t.titulo}>
        <div role="status" aria-label={t.cargando} className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="grid gap-6">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-96 w-full" />
          </div>
          <div className="grid gap-6">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        </div>
      </Pagina>
    );
  }

  if (barberia.isError || servicios.isError) {
    const error = barberia.isError ? barberia.error : servicios.error;
    return (
      <Pagina titulo={t.titulo}>
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => {
            if (barberia.isError) void barberia.refetch();
            if (servicios.isError) void servicios.refetch();
          }}
        />
      </Pagina>
    );
  }

  const datos = barberia.data;
  if (!datos || !sonReglasCompletas(datos.reglas)) {
    return (
      <Pagina titulo={t.titulo}>
        <EstadoError
          mensaje={t.errorCarga}
          textoReintentar={t.reintentar}
          alReintentar={() => void barberia.refetch()}
        />
      </Pagina>
    );
  }

  return (
    <FormularioReglas
      key={datos.id}
      barberiaId={datos.id}
      reglas={datos.reglas}
      servicios={servicios.data ?? []}
    />
  );
}
