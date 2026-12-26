// Ruta /resumen (PNL-02, PNL-03, ADM-13, D-156, T10.362, T10.363):
// - Encabezado con saludo, fecha larga local y único botón rojo "Nueva cita" (si publicada).
// - TarjetaBarberiaPausada arriba (sin botón rojo), bloque unificado "Te necesita", tres tarjetas
//   de métricas a igual altura, "Próximas citas" y "Últimos 7 días" compacto.
// - Actualización cada 30 s solo con la pestaña visible sin solapar peticiones ni borrar datos ante
//   fallos de red, 5xx o 429 (con 401/403/404 no conserva los datos).
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { EyeOff, Plus } from 'lucide-react';
import { DateTime } from 'luxon';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { actualizarVisibilidadBarberia, claveBarberia } from '@/api/barberias';
import { clavePendientes, usePendientes } from '@/api/bloqueos';
import { useCitas } from '@/api/citas';
import type { ConfiguracionBarberia, DetalleBarberia } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { claveResumen, invalidarPanel, useConfiguracion, useResumen } from '@/api/panel';
import { usePersonal } from '@/api/personal';
import { AvisoActualizacionFallida } from '@/componentes/aviso-actualizacion-fallida';
import { avisarError, avisarExito } from '@/componentes/avisos';
import { BarraProgreso } from '@/componentes/barra-progreso';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { formatearInstanteRegreso } from '@/componentes/tarjeta-visibilidad-barberia';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import {
  clasificarFalloActualizacion,
  useActualizacionVisible,
} from '@/utilidades/usar-actualizacion-visible';

import { destinoPaso } from './configuracion-pasos';
import { ListaConfiguracion } from './configurar';
import { contarCitasDelDia, TarjetasMetricasResumen } from './resumen-metricas';
import { BloqueProximasResumen } from './resumen-proximas';
import { GraficoSemanalResumen } from './resumen-semana';
import { BloqueTeNecesita } from './resumen-te-necesita';

const t = textos.configuracion;
const r = textos.resumen;
// El listado admite rangos históricos. Se pide una fila para saber si hubo citas fuera del Resumen.
const HISTORIAL = { desde: '0100-01-01', hasta: '9999-12-30', limite: 1 };

function primerNombre(nombre: string | null | undefined): string {
  const limpio = (nombre ?? '').trim();
  if (!limpio) return '';
  return limpio.split(/\s+/)[0] ?? limpio;
}

function fechaLargaLocal(fechaIso: string, zonaHoraria?: string): string {
  const dt = DateTime.fromISO(fechaIso, { zone: zonaHoraria || 'UTC' }).setLocale('es');
  if (!dt.isValid) return '';
  const formateada = dt.toFormat("cccc d 'de' LLLL");
  return formateada.charAt(0).toUpperCase() + formateada.slice(1);
}

function TarjetaConfiguracion({ configuracion }: { configuracion: ConfiguracionBarberia }) {
  const { progreso, pasos } = configuracion;
  const siguiente = pasos.find((paso) => paso.requerido && !paso.completo);
  if (!siguiente) return null;
  return (
    <Card data-testid="tarjeta-configuracion" className="py-4">
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.titulo}</h2>
          <Button asChild variant="outline">
            <Link to="/configurar">{t.verTodo}</Link>
          </Button>
        </div>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {t.progreso(progreso.completos, progreso.total)}
        </p>
        <BarraProgreso
          valor={progreso.completos}
          total={progreso.total}
          etiqueta={t.progresoEtiqueta}
        />
        <Button asChild className="justify-self-start">
          <Link to={destinoPaso(siguiente) ?? '/configurar'}>
            {t.pasos[siguiente.codigo].boton}
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

// O4 (D-83, RN-PAU-B, D-156): se conserva arriba, siempre sin botón rojo (el único botón rojo
// del Resumen publicado es "Nueva cita").
function TarjetaBarberiaPausada({
  barberiaId,
  fechaRegresoEn,
  zonaHoraria,
  vencida,
}: {
  barberiaId: string;
  fechaRegresoEn: string | null;
  zonaHoraria?: string;
  vencida: boolean;
}) {
  const clienteConsultas = useQueryClient();
  const reactivar = useMutation({
    mutationFn: () => actualizarVisibilidadBarberia(barberiaId, { visibleParaClientes: true }),
    onSuccess: (datos) => {
      clienteConsultas.setQueryData<DetalleBarberia>(claveBarberia(barberiaId), (actual) =>
        actual
          ? {
              ...actual,
              visibleParaClientes: datos.visibleParaClientes,
              fechaRegresoEn: datos.fechaRegresoEn,
            }
          : actual,
      );
      void invalidarPanel(clienteConsultas, barberiaId);
      avisarExito(r.pausada.reactivada);
    },
    onError: (falla) => avisarError(mensajeDeError(falla)),
  });

  const fechaTexto =
    fechaRegresoEn && zonaHoraria ? formatearInstanteRegreso(fechaRegresoEn, zonaHoraria) : null;
  const titulo = vencida ? r.pausada.tituloVencida : r.pausada.tituloActiva;
  const texto =
    vencida && fechaTexto
      ? r.pausada.textoVencida(fechaTexto)
      : fechaTexto
        ? r.pausada.textoConFecha(fechaTexto)
        : r.pausada.textoSinFecha;

  return (
    <Card data-testid="tarjeta-barberia-pausada" className="border-2 border-acento py-4">
      <CardContent className="flex flex-wrap items-center gap-3">
        <EyeOff
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-6 shrink-0 text-acento-texto"
        />
        <div className="min-w-0 flex-1 basis-48">
          <h2 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{titulo}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{texto}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={reactivar.isPending}
            onClick={() => reactivar.mutate()}
          >
            {reactivar.isPending ? r.pausada.reactivando : r.pausada.reactivar}
          </Button>
          {!vencida ? (
            <Button asChild variant="ghost">
              <Link to="/barberia">{r.pausada.configurar}</Link>
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function Resumen() {
  const { perfil } = useSesion();
  const { barberiaId } = useBarberiaActiva();
  const clienteConsultas = useQueryClient();
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const configuracion = useConfiguracion();
  const resumen = useResumen();
  const pendientes = usePendientes(barberiaId);
  const barberia = useBarberiaGestion();
  const personal = usePersonal();
  const zonaHoraria = barberia.data?.zonaHoraria;
  const titulo = textos.inicio.saludo(primerNombre(perfil?.nombre));
  const refTituloProximas = useRef<HTMLHeadingElement | null>(null);

  const nombresBarberos = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const fila of personal.data?.datos ?? []) {
      if (fila.barbero) mapa.set(fila.barbero.id, fila.barbero.nombreVisible);
    }
    return mapa;
  }, [personal.data]);

  const nombreDe = useCallback(
    (id: string | null) => (id ? (nombresBarberos.get(id) ?? null) : null),
    [nombresBarberos],
  );

  // Ajuste 1: conserva datos visibles SOLO ante fallo de red, 5xx o 429 (nunca 401/403/404).
  const motivoFalloResumen = resumen.isError ? clasificarFalloActualizacion(resumen.error) : null;
  const motivoFalloConfig = configuracion.isError
    ? clasificarFalloActualizacion(configuracion.error)
    : null;
  const motivoFalloPendientes = pendientes.isError
    ? clasificarFalloActualizacion(pendientes.error)
    : null;

  const conservarResumen = Boolean(
    resumen.data && (!resumen.isError || motivoFalloResumen !== null),
  );
  const conservarConfig = Boolean(
    configuracion.data && (!configuracion.isError || motivoFalloConfig !== null),
  );
  const datosResumen = conservarResumen ? resumen.data : undefined;
  const datosConfig = conservarConfig ? configuracion.data : undefined;

  const tieneCitasEnResumen = Boolean(
    datosResumen &&
    (datosResumen.citas.total > 0 ||
      datosResumen.proximas.length > 0 ||
      datosResumen.serieSemanal?.some((dia) => dia.citas > 0)),
  );
  const consultarHistorial =
    datosConfig?.publicada === false && Boolean(datosResumen) && !tieneCitasEnResumen;
  const historial = useCitas(consultarHistorial ? barberiaId : null, HISTORIAL);
  const cargandoHistorial = consultarHistorial && historial.isPending;
  const tieneCitas = tieneCitasEnResumen || (historial.data?.meta.total ?? 0) > 0;
  const mostrarLista =
    datosConfig?.publicada === false &&
    ((resumen.isError && !datosResumen) ||
      (Boolean(datosResumen) && !cargandoHistorial && !tieneCitas));

  // Ajuste 2: refresco cada 30 s solo con pestaña visible, sin solapar peticiones ni tocar ['citas', id].
  const refrescar = useCallback(() => {
    if (!barberiaId) return;
    if (clienteConsultas.isFetching({ queryKey: claveResumen(barberiaId), exact: true }) === 0) {
      void clienteConsultas.refetchQueries({ queryKey: claveResumen(barberiaId), exact: true });
    }
    if (clienteConsultas.isFetching({ queryKey: clavePendientes(barberiaId), exact: true }) === 0) {
      void clienteConsultas.refetchQueries({ queryKey: clavePendientes(barberiaId), exact: true });
    }
  }, [barberiaId, clienteConsultas]);

  useActualizacionVisible(refrescar, {
    activo: Boolean(barberiaId) && !mostrarLista,
  });

  // Ajuste 5: al volver desde CitaPanel (?desde=resumen), enfoca la fila cuando los datos ya cargaron.
  const estadoNav = ubicacion.state as { enfocarCitaId?: string } | null;
  const enfocarCitaId = estadoNav?.enfocarCitaId ?? null;
  useEffect(() => {
    if (!enfocarCitaId || !datosResumen || mostrarLista) return;
    const fila = document.querySelector<HTMLElement>(
      `[data-cita-id="${CSS.escape(enfocarCitaId)}"]`,
    );
    if (fila) fila.focus();
    else refTituloProximas.current?.focus();
    void navegar(ubicacion.pathname + ubicacion.search, { replace: true, state: null });
  }, [enfocarCitaId, datosResumen, mostrarLista, navegar, ubicacion.pathname, ubicacion.search]);

  const reintentar = () => {
    void configuracion.refetch();
    void resumen.refetch();
    void pendientes.refetch();
  };

  const avisoActualizacion =
    resumen.isError && datosResumen && motivoFalloResumen
      ? { motivo: motivoFalloResumen, actualizadoEn: resumen.dataUpdatedAt }
      : pendientes.isError && pendientes.data && motivoFalloPendientes
        ? { motivo: motivoFalloPendientes, actualizadoEn: pendientes.dataUpdatedAt }
        : configuracion.isError && datosConfig && motivoFalloConfig
          ? { motivo: motivoFalloConfig, actualizadoEn: configuracion.dataUpdatedAt }
          : null;

  let cuerpo: React.ReactNode;
  if (mostrarLista && datosConfig) {
    cuerpo = <ListaConfiguracion configuracion={datosConfig} />;
  } else if ((configuracion.isError && !datosConfig) || (resumen.isError && !datosResumen)) {
    cuerpo = (
      <EstadoError mensaje={t.error} textoReintentar={t.reintentar} alReintentar={reintentar} />
    );
  } else if (!datosConfig || !datosResumen || !barberiaId || cargandoHistorial) {
    cuerpo = (
      <div className="grid gap-4" aria-hidden="true">
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
        <Skeleton className="h-52 w-full" />
      </div>
    );
  } else {
    const publicada = datosConfig.publicada;
    const pausada = datosConfig.visibleParaClientes === false;
    const pausaVencida = datosResumen.avisos.some((aviso) => aviso.tipo === 'BARBERIA_PAUSADA');
    const citasDeHoy = contarCitasDelDia(datosResumen.citas);

    cuerpo = (
      <>
        {avisoActualizacion ? (
          <AvisoActualizacionFallida
            motivo={avisoActualizacion.motivo}
            actualizadoEn={avisoActualizacion.actualizadoEn}
            zonaHoraria={zonaHoraria}
          />
        ) : null}
        {!publicada ? <TarjetaConfiguracion configuracion={datosConfig} /> : null}
        {pausada ? (
          <TarjetaBarberiaPausada
            barberiaId={barberiaId}
            fechaRegresoEn={datosConfig.fechaRegresoEn ?? null}
            zonaHoraria={zonaHoraria}
            vencida={pausaVencida}
          />
        ) : null}

        <div
          data-testid="resumen-disposicion"
          className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]"
        >
          <BloqueTeNecesita
            barberiaId={barberiaId}
            zona={zonaHoraria ?? 'America/Guayaquil'}
            pendientes={pendientes.data?.datos ?? []}
            totalPendientes={pendientes.data?.total ?? 0}
            avisos={datosResumen.avisos}
            nombreDe={nombreDe}
            className="xl:col-start-1"
          />
          <BloqueProximasResumen
            barberiaId={barberiaId}
            fechaHoy={datosResumen.fecha}
            zonaHoraria={zonaHoraria ?? 'America/Guayaquil'}
            citasHoySinCanceladas={citasDeHoy}
            proximas={datosResumen.proximas}
            alVencerAnticipo={refrescar}
            refTitulo={refTituloProximas}
            className="xl:col-start-2 xl:row-span-3 xl:row-start-1"
          />
          <TarjetasMetricasResumen resumen={datosResumen} className="xl:col-start-1" />
          <GraficoSemanalResumen
            key={barberiaId}
            barberiaId={barberiaId}
            resumen={datosResumen}
            className="xl:col-start-1"
          />
        </div>
      </>
    );
  }

  const mostrarNuevaCita = !mostrarLista && datosConfig?.publicada === true;
  const subtituloFecha =
    !mostrarLista && datosResumen ? fechaLargaLocal(datosResumen.fecha, zonaHoraria) : undefined;

  return (
    <Pagina
      titulo={mostrarLista ? t.titulo : titulo}
      subtitulo={subtituloFecha || undefined}
      ancho={mostrarLista ? undefined : 'ancho'}
      acciones={
        mostrarNuevaCita ? (
          <Button asChild>
            <Link to="/agenda/citas/nueva">
              <Plus aria-hidden="true" strokeWidth={1.75} />
              {r.nuevaCita}
            </Link>
          </Button>
        ) : undefined
      }
    >
      {cuerpo}
    </Pagina>
  );
}
