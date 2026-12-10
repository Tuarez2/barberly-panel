// /agenda/citas/nueva (RES-16, D-66, D-67; Figma 23:1981): registrar una cita desde el panel, en una
// sola página: servicio → barbero → fecha y hora → cliente → notas. Los horarios salen de GET
// disponibilidad y se muestran en la zona de la barbería (RN-38). Cada intento de registro lleva una
// claveIdempotencia que se reutiliza en los reintentos con los mismos datos.
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';

import { useBuscarCliente, useRegistrarCita } from '@/api/citas';
import { useBarberosBarberia, useDisponibilidad } from '@/api/citas-detalle';
import { ErrorApi } from '@/api/cliente';
import { MAXIMO_NOTAS_CITA, NOMBRE_MAXIMO } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { useServiciosGestion } from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { ConfirmarSalida, useCambiosSinGuardar } from '@/componentes/barra-cambios';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoTexto } from '@/componentes/campo-texto';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal, hoyEnBarberia } from '@/utilidades/zona-horaria';

import {
  aCuerpoCita,
  esquemaFormularioCita,
  normalizarTelefonoEcuador,
  type ValoresCita,
} from './registrar-cita-esquema';

const t = textos.registrarCita;

const CLASE_OPCION =
  'cuerpo-fuerte inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-boton border border-borde bg-superficie px-4 text-tinta outline-none transition-colors hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-pressed:border-tinta aria-pressed:bg-fondo aria-pressed:ring-1 aria-pressed:ring-tinta';

const CODIGOS_DE_HORARIO = [
  'HORARIO_OCUPADO',
  'BARBERO_NO_DISPONIBLE',
  'HORARIO_PASADO',
  'FUERA_DE_HORARIO',
  'CRUCE_DEL_CLIENTE',
];

function Mensaje({ id, texto }: { id: string; texto?: string }) {
  if (!texto) return null;
  return (
    <p id={id} role="alert" className={cn(tipografia.textoChico, 'text-error')}>
      {texto}
    </p>
  );
}

function Grupo({
  titulo,
  children,
  ...resto
}: { titulo: string; children: React.ReactNode } & React.ComponentProps<'fieldset'>) {
  return (
    <fieldset className="grid gap-2" {...resto}>
      <legend className={cn(tipografia.cuerpoFuerte, 'mb-1 text-tinta')}>{titulo}</legend>
      {children}
    </fieldset>
  );
}

interface Props {
  barberiaId: string;
  zona: string;
}

function FormularioCita({ barberiaId, zona }: Props) {
  const navegar = useNavigate();
  const clienteConsultas = useQueryClient();
  const [params] = useSearchParams();
  const servicios = useServiciosGestion();
  const barberos = useBarberosBarberia(barberiaId);
  const registrar = useRegistrarCita(barberiaId);
  const hoy = hoyEnBarberia(zona);

  const fechaUrl = params.get('fecha');
  const [precarga] = useState<{
    barberoId: string;
    fecha: string;
    hora: string;
  } | null>(() => {
    const hora = params.get('hora');
    return hora && /^\d{2}:\d{2}$/.test(hora)
      ? {
          barberoId: params.get('barberoId') ?? '',
          fecha: fechaUrl && /^\d{4}-\d{2}-\d{2}$/.test(fechaUrl) ? fechaUrl : hoy,
          hora,
        }
      : null;
  });
  const precargaConsumida = useRef(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [terminado, setTerminado] = useState<string | null>(null);
  const [sinVincular, setSinVincular] = useState(false);
  const [usado, setUsado] = useState<{ nombre: string; telefono: string } | null>(null);

  const formulario = useForm<ValoresCita>({
    resolver: zodResolver(esquemaFormularioCita),
    defaultValues: {
      servicioId: '',
      barberoId: params.get('barberoId') ?? '',
      fecha: fechaUrl && /^\d{4}-\d{2}-\d{2}$/.test(fechaUrl) ? fechaUrl : hoy,
      hora: '',
      telefono: '',
      clienteId: '',
      nombre: '',
      notas: '',
    },
  });
  const { control, setValue, setError, clearErrors, getValues } = formulario;
  const { errors, isDirty } = formulario.formState;
  const [servicioId, barberoId, fecha, hora, telefono, clienteId] = useWatch({
    control,
    name: ['servicioId', 'barberoId', 'fecha', 'hora', 'telefono', 'clienteId'],
  });

  const bloqueador = useCambiosSinGuardar(isDirty && terminado === null);
  useEffect(() => {
    if (terminado !== null) void navegar(`/agenda?vista=dia&fecha=${terminado}`);
  }, [terminado, navegar]);

  // Clave de idempotencia por intento (D2): se renueva solo si cambian los datos enviados.
  const claveRef = useRef<{ huella: string; clave: string } | null>(null);
  const enviandoRef = useRef(false);
  function claveDe(huella: string): string {
    if (claveRef.current?.huella !== huella) {
      claveRef.current = { huella, clave: crypto.randomUUID() };
    }
    return claveRef.current.clave;
  }

  const listaServicios = (servicios.data ?? []).filter((s) => s.activo);
  const listaBarberos = barberos.data ?? [];
  const barberoElegido = listaBarberos.find((b) => b.id === barberoId);
  const disponibilidad = useDisponibilidad(barberiaId, servicioId, barberoId, fecha);
  const horarios = (disponibilidad.data?.horarios ?? []).map((h) => ({
    iniciaEn: h.iniciaEn,
    hora: aFechaHoraLocal(h.iniciaEn, zona).hora,
  }));

  // Cambiar servicio, barbero o fecha invalida la hora elegida.
  useEffect(() => {
    setValue('hora', '');
    clearErrors('hora');
  }, [servicioId, barberoId, fecha, setValue, clearErrors]);

  // Si el barbero elegido no ofrece el servicio, se deselecciona.
  useEffect(() => {
    if (servicioId && barberoElegido && !barberoElegido.servicios.includes(servicioId)) {
      setValue('barberoId', '', { shouldDirty: true });
    }
  }, [servicioId, barberoElegido, setValue]);

  // Precarga desde la Agenda: la hora solo se selecciona si sigue disponible; si no, se avisa.
  useEffect(() => {
    if (!precarga || precargaConsumida.current || !disponibilidad.data) return;
    if (barberoId !== precarga.barberoId || fecha !== precarga.fecha) return;
    precargaConsumida.current = true;
    if (horarios.some((h) => h.hora === precarga.hora)) {
      setValue('hora', precarga.hora, { shouldDirty: true });
    } else {
      setError('hora', { type: 'precarga', message: t.horaNoDisponible(precarga.hora) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar los horarios
  }, [disponibilidad.data]);

  // Cliente (D-66): teléfono primero; la coincidencia ofrece «Usar <nombre>».
  const telefonoNormal = normalizarTelefonoEcuador(telefono);
  const busqueda = useBuscarCliente(barberiaId, telefonoNormal);
  const coincidencia = busqueda.data?.[0];
  // Editar el teléfono descarta al cliente elegido con «Usar».
  useEffect(() => {
    const suscripcion = formulario.watch((_, { name }) => {
      if (name !== 'telefono') return;
      setSinVincular(false);
      if (getValues('clienteId') !== '') {
        setValue('clienteId', '');
        setUsado(null);
      }
    });
    return () => suscripcion.unsubscribe();
  }, [formulario, getValues, setValue]);

  function usarCliente(id: string, nombre: string) {
    setValue('clienteId', id, { shouldDirty: true });
    clearErrors(['clienteId', 'nombre']);
    setSinVincular(false);
    setUsado({ nombre, telefono: telefonoNormal ?? '' });
  }

  function dejarSinVincular() {
    setValue('clienteId', '', { shouldDirty: true });
    clearErrors('clienteId');
    setUsado(null);
    setSinVincular(true);
  }

  function alFallar(error: unknown) {
    const codigo = error instanceof ErrorApi ? error.codigo : 'DEFECTO';
    const texto = t.errores[codigo] ?? t.errores.DEFECTO!;
    if (CODIGOS_DE_HORARIO.includes(codigo)) {
      setValue('hora', '');
      setError('hora', { type: 'servidor', message: texto });
      void clienteConsultas.invalidateQueries({
        queryKey: ['barberias', barberiaId, 'disponibilidad'],
      });
    } else {
      setProblema(texto);
    }
  }

  function enviar(valores: ValoresCita) {
    if (enviandoRef.current) return;
    if (busqueda.isFetching) return setError('telefono', { message: t.comprobandoTelefono });
    if (coincidencia && !sinVincular && valores.clienteId === '') {
      return setError('clienteId', { message: t.usarCoincidencia });
    }
    if (!horarios.some((h) => h.hora === valores.hora)) {
      return setError('hora', { message: t.elegirHorario });
    }
    setProblema(null);
    const cuerpo = aCuerpoCita(valores, zona);
    const claveIdempotencia = claveDe(JSON.stringify(cuerpo));
    enviandoRef.current = true;
    registrar.mutate(
      { ...cuerpo, claveIdempotencia },
      {
        onSuccess: () => {
          avisarExito(t.registrada);
          setTerminado(valores.fecha);
        },
        onError: alFallar,
        onSettled: () => {
          enviandoRef.current = false;
        },
      },
    );
  }

  const enviando = registrar.isPending;
  const seleccionados = servicioId !== '' && barberoId !== '' && fecha !== '';

  let bloqueHorarios: React.ReactNode;
  if (!seleccionados) {
    bloqueHorarios = (
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
        {t.elegirParaVerHorarios}
      </p>
    );
  } else if (disponibilidad.isError) {
    bloqueHorarios = (
      <EstadoError
        mensaje={t.errorHorarios}
        textoReintentar={t.reintentar}
        alReintentar={() => void disponibilidad.refetch()}
      />
    );
  } else if (!disponibilidad.data) {
    bloqueHorarios = (
      <p role="status" className={cn(tipografia.textoChico, 'text-texto-secundario')}>
        {t.cargandoHorarios}
      </p>
    );
  } else if (horarios.length === 0) {
    bloqueHorarios = <p className="cuerpo text-tinta">{t.sinHorarios}</p>;
  } else {
    bloqueHorarios = (
      <div role="group" aria-label={t.horario} className="flex flex-wrap gap-2">
        {horarios.map((h) => (
          <button
            key={h.iniciaEn}
            type="button"
            aria-pressed={hora === h.hora}
            className={CLASE_OPCION}
            onClick={() => {
              setValue('hora', h.hora, { shouldDirty: true });
              clearErrors('hora');
            }}
          >
            {h.hora}
          </button>
        ))}
      </div>
    );
  }

  return (
    <Form {...formulario}>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void formulario.handleSubmit(enviar)(e);
        }}
        className="grid gap-6"
      >
        {problema ? <AvisoError mensaje={problema} /> : null}

        <Grupo titulo={t.servicio} aria-describedby="error-servicio">
          {servicios.isPending ? <Skeleton className="h-11 w-full" /> : null}
          {servicios.data && listaServicios.length === 0 ? (
            <p className="cuerpo text-tinta">{t.sinServicios}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {listaServicios.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={servicioId === s.id}
                className={CLASE_OPCION}
                onClick={() => {
                  setValue('servicioId', s.id, { shouldDirty: true });
                  clearErrors('servicioId');
                }}
              >
                {s.nombre}
              </button>
            ))}
          </div>
          <Mensaje id="error-servicio" texto={errors.servicioId?.message} />
        </Grupo>

        <Grupo titulo={t.barbero} aria-describedby="error-barbero">
          {barberos.isPending ? <Skeleton className="h-11 w-full" /> : null}
          <div className="flex flex-wrap gap-2">
            {listaBarberos.map((b) => {
              const noOfrece = servicioId !== '' && !b.servicios.includes(servicioId);
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={noOfrece}
                  aria-pressed={barberoId === b.id}
                  aria-describedby={noOfrece ? `razon-${b.id}` : undefined}
                  className={CLASE_OPCION}
                  onClick={() => {
                    setValue('barberoId', b.id, { shouldDirty: true });
                    clearErrors('barberoId');
                  }}
                >
                  {b.nombreVisible}
                  {noOfrece ? (
                    <span id={`razon-${b.id}`} className="texto-chico text-texto-secundario">
                      {t.noOfreceServicio}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
          <Mensaje id="error-barbero" texto={errors.barberoId?.message} />
        </Grupo>

        <div className="grid gap-3">
          <CampoTexto control={control} nombre="fecha" etiqueta={t.fecha} type="date" min={hoy} />
          <Grupo titulo={t.horario} aria-describedby="error-hora">
            {bloqueHorarios}
            <Mensaje id="error-hora" texto={errors.hora?.message} />
          </Grupo>
        </div>

        <Grupo titulo={t.cliente} aria-describedby="error-cliente">
          <div className="grid grid-cols-[auto_1fr] items-end gap-2">
            <span className={cn(tipografia.cuerpo, 'flex h-11 items-center text-tinta')}>
              {t.prefijo}
            </span>
            <CampoTexto
              control={control}
              nombre="telefono"
              etiqueta={t.telefono}
              inputMode="tel"
              autoComplete="off"
              ayuda={t.ayudaTelefono}
            />
          </div>
          {busqueda.isFetching ? (
            <p role="status" className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.buscandoCliente}
            </p>
          ) : null}
          {busqueda.isError ? (
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.errorBuscar}</p>
          ) : null}
          {clienteId !== '' && usado ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="cuerpo-fuerte text-tinta">{t.usando(usado.nombre)}</span>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setValue('clienteId', '', { shouldDirty: true });
                  setUsado(null);
                }}
              >
                {t.cambiarCliente}
              </Button>
              <Button type="button" variant="outline" onClick={() => dejarSinVincular()}>
                {t.seguirSinVincular}
              </Button>
            </div>
          ) : null}
          {clienteId === '' && coincidencia && !busqueda.isFetching ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className={CLASE_OPCION}
                onClick={() => usarCliente(coincidencia.id, coincidencia.nombre)}
              >
                {t.usar(coincidencia.nombre)}
              </button>
              {sinVincular ? null : (
                <Button type="button" variant="outline" onClick={() => dejarSinVincular()}>
                  {t.seguirSinVincular}
                </Button>
              )}
            </div>
          ) : null}
          <Mensaje id="error-cliente" texto={errors.clienteId?.message} />
          {clienteId === '' && (!coincidencia || sinVincular) && !busqueda.isFetching ? (
            <CampoTexto
              control={control}
              nombre="nombre"
              etiqueta={t.nombre}
              autoComplete="off"
              maxLength={NOMBRE_MAXIMO}
            />
          ) : null}
        </Grupo>

        <CampoAreaTexto
          control={control}
          nombre="notas"
          etiqueta={t.notas}
          ayuda={t.ayudaNotas(MAXIMO_NOTAS_CITA)}
          rows={3}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={enviando}>
            {enviando ? t.registrando : t.registrar}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={enviando}
            onClick={() => void navegar(`/agenda?vista=dia&fecha=${getValues('fecha')}`)}
          >
            {textos.guardado.cancelar}
          </Button>
        </div>
      </form>
      <ConfirmarSalida
        bloqueador={bloqueador}
        titulo={t.salirTitulo}
        descripcion={t.salirDescripcion}
        textoQuedarse={t.quedarse}
        textoSalir={t.salir}
      />
    </Form>
  );
}

export function RegistrarCita() {
  const { barberiaId } = useBarberiaActiva();
  const barberia = useBarberiaGestion();
  const zona = barberia.data?.zonaHoraria;

  let cuerpo: React.ReactNode;
  if (barberia.isError || !barberiaId) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void barberia.refetch()}
      />
    );
  } else if (!zona) {
    cuerpo = (
      <div className="grid gap-3" role="status" aria-label={t.cargando}>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  } else {
    cuerpo = <FormularioCita barberiaId={barberiaId} zona={zona} />;
  }

  return (
    <Pagina
      titulo={t.titulo}
      migas={[{ texto: textos.panel.agenda, ruta: '/agenda' }, { texto: t.titulo }]}
    >
      {cuerpo}
    </Pagina>
  );
}
