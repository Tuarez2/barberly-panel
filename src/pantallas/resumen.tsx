// Ruta /resumen (PNL-02, PNL-03, ADM-13, E4B.P T8.63): aviso compacto de visibilidad, métricas del
// día (con cobrado y esperado), comparativa semanal y gráfico de barras puro en SVG, avisos
// enlazados a su destino (incluyendo citas sin cerrar → Agenda filtrada) y próximas citas.
import {
  Bell,
  Calendar,
  CalendarClock,
  CalendarX,
  Clock,
  Clock3,
  DollarSign,
  Eye,
  EyeOff,
  Gauge,
  type LucideIcon,
  Rocket,
  UserPlus,
  UserRoundX,
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';

import { actualizarVisibilidadBarberia, claveBarberia } from '@/api/barberias';
import { usePendientes } from '@/api/bloqueos';
import type {
  AvisoResumen,
  ComparacionSemanaAnterior,
  ConfiguracionBarberia,
  DetalleBarberia,
  PuntoSerieSemanal,
  ResumenDia,
} from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { invalidarPanel, useConfiguracion, useResumen } from '@/api/panel';
import { avisarError, avisarExito } from '@/componentes/avisos';
import { BarraProgreso } from '@/componentes/barra-progreso';
import { Chip } from '@/componentes/chip';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { FilaOpcion } from '@/componentes/fila-opcion';
import type { ContextoMarcoPanel } from '@/componentes/marco-panel';
import { Pagina } from '@/componentes/pagina';
import { SelectorTema } from '@/componentes/selector-tema';
import { formatearInstanteRegreso } from '@/componentes/tarjeta-visibilidad-barberia';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { PREFIJO_VISIBLE_OCULTA } from '@/sesion/almacen-barberia-activa';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { etiquetaContadorNotificaciones } from './notificaciones-utilidades';

import { DESTINO_PASO } from './configuracion-pasos';

const t = textos.configuracion;
const r = textos.resumen;

const claveOculta = (barberiaId: string) => `${PREFIJO_VISIBLE_OCULTA}${barberiaId}`;

function leerOculta(barberiaId: string): boolean {
  try {
    return localStorage.getItem(claveOculta(barberiaId)) === '1';
  } catch {
    return false;
  }
}

function TarjetaConfiguracion({
  configuracion,
  barberiaId,
}: {
  configuracion: ConfiguracionBarberia;
  barberiaId: string;
}) {
  const [oculta, setOculta] = useState(() => leerOculta(barberiaId));
  const { progreso, pasos, publicada, visibleParaClientes } = configuracion;
  const completa = progreso.completos >= progreso.total;

  if (completa) {
    if (oculta || !visibleParaClientes) return null;
    // Solo cierra este aviso en este navegador: la barbería sigue visible para los clientes.
    const cerrarAviso = () => {
      try {
        localStorage.setItem(claveOculta(barberiaId), '1');
      } catch {
        // Sin almacenamiento solo se oculta en esta visita.
      }
      setOculta(true);
    };
    return (
      <div
        role="status"
        data-testid="aviso-visible"
        className="flex flex-wrap items-center justify-between gap-2 rounded-tarjeta border border-borde bg-superficie px-4 py-2.5"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Eye aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0 text-exito" />
          <p className={cn(tipografia.textoChico, 'text-tinta')}>
            <strong className="font-semibold">{t.visibleTitulo}</strong>
            <span className="text-texto-secundario"> · {t.visibleTexto}</span>
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={cerrarAviso}>
          {t.entendido}
        </Button>
      </div>
    );
  }

  const siguiente = pasos.find((paso) => paso.requerido && !paso.completo);
  return (
    <Card
      data-testid="tarjeta-configuracion"
      className={cn('py-4', !publicada && 'border-2 border-acento')}
    >
      <CardContent className="grid gap-3">
        <div className="flex items-center gap-3">
          <Rocket aria-hidden="true" strokeWidth={1.75} className="size-6 shrink-0 text-primario" />
          <div className="min-w-0 flex-1">
            <h2 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.titulo}</h2>
            {publicada ? null : (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.noVisible}</p>
            )}
          </div>
          <Link
            to="/configurar"
            className={cn(
              tipografia.textoChico,
              'font-semibold text-tinta underline underline-offset-4',
            )}
          >
            {t.verTodo}
          </Link>
        </div>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {t.progreso(progreso.completos, progreso.total)}
        </p>
        <BarraProgreso
          valor={progreso.completos}
          total={progreso.total}
          etiqueta={t.progresoEtiqueta}
        />
        {siguiente ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={cn(tipografia.cuerpo, 'text-tinta')}>
              <span className="text-texto-secundario">{t.siguiente}: </span>
              {t.pasos[siguiente.codigo].titulo}
            </p>
            <Button asChild>
              <Link to={DESTINO_PASO[siguiente.codigo].ruta}>
                {t.pasos[siguiente.codigo].boton}
              </Link>
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

const DIAS_CORTOS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

// Si la cita es hoy muestra solo la hora ("15:30"); otro día agrega el día corto ("Dom 6 · 09:15").
function etiquetaProxima(iso: string, fechaHoy: string, zonaHoraria: string): string {
  const local = aFechaHoraLocal(iso, zonaHoraria);
  if (local.fecha === fechaHoy) return local.hora;
  const dia = DateTime.fromISO(local.fecha, { zone: zonaHoraria });
  const nombre = DIAS_CORTOS[dia.weekday - 1] ?? '';
  return `${nombre} ${dia.day} · ${local.hora}`;
}

function etiquetaDiaCorto(fecha: string): string {
  const dia = DateTime.fromISO(fecha, { zone: 'UTC' });
  if (!dia.isValid) return fecha.slice(-2);
  return DIAS_CORTOS[dia.weekday - 1] ?? fecha.slice(-2);
}

const ICONO_AVISO: Record<AvisoResumen['tipo'], LucideIcon> = {
  INVITACION_PENDIENTE: UserPlus,
  BARBERO_SIN_HORARIO: CalendarClock,
  CITAS_SIN_CERRAR: Clock,
  CITAS_FUERA_DE_HORARIO: CalendarX,
  CLIENTES_INACTIVOS: UserRoundX,
  BARBERIA_PAUSADA: EyeOff,
};

function textoAviso(aviso: AvisoResumen): string {
  switch (aviso.tipo) {
    case 'INVITACION_PENDIENTE':
      return r.aviso.INVITACION_PENDIENTE(aviso.nombre);
    case 'BARBERO_SIN_HORARIO':
      return r.aviso.BARBERO_SIN_HORARIO(aviso.nombre);
    case 'CITAS_SIN_CERRAR':
      return r.aviso.CITAS_SIN_CERRAR(aviso.cantidad, aviso.nombre);
    case 'CITAS_FUERA_DE_HORARIO':
      return r.aviso.CITAS_FUERA_DE_HORARIO(aviso.cantidad);
    case 'CLIENTES_INACTIVOS':
      return r.aviso.CLIENTES_INACTIVOS(aviso.cantidad);
    case 'BARBERIA_PAUSADA':
      return r.aviso.BARBERIA_PAUSADA();
  }
}

// Equipo para invitaciones y barberos sin horario; Agenda filtrada en el barbero para citas sin
// cerrar (T8.63); /clientes-inactivos para retencion (E4D.B); /barberia para pausa (O4, D-83).
function destinoAviso(aviso: AvisoResumen): string | null {
  if (aviso.tipo === 'INVITACION_PENDIENTE' || aviso.tipo === 'BARBERO_SIN_HORARIO') {
    return aviso.membresiaId ? `/equipo/${aviso.membresiaId}` : '/equipo';
  }
  if (aviso.tipo === 'CITAS_SIN_CERRAR') {
    return aviso.barberoId
      ? `/agenda?vista=lista&barbero=${encodeURIComponent(aviso.barberoId)}`
      : '/agenda?vista=lista';
  }
  if (aviso.tipo === 'CLIENTES_INACTIVOS') {
    return '/clientes-inactivos';
  }
  if (aviso.tipo === 'BARBERIA_PAUSADA') {
    return '/barberia';
  }
  return null;
}

function FilaAviso({ aviso, primera }: { aviso: AvisoResumen; primera: boolean }) {
  const Icono = ICONO_AVISO[aviso.tipo];
  const destino = destinoAviso(aviso);
  return (
    <li>
      <FilaOpcion
        primera={primera}
        icono={Icono}
        iconoClassName="text-aviso"
        etiqueta={textoAviso(aviso)}
        to={destino ?? undefined}
      />
    </li>
  );
}

function Metrica({
  etiqueta,
  valor,
  detalle,
  icono: Icono,
}: {
  etiqueta: string;
  valor: string;
  detalle?: string;
  icono: LucideIcon;
}) {
  return (
    <Card data-testid={`metrica-${etiqueta}`} className="gap-1 py-4">
      <CardContent className="grid gap-1">
        <div className="flex items-center justify-between gap-2">
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{etiqueta}</p>
          <Icono
            aria-hidden="true"
            strokeWidth={1.75}
            className="size-4 shrink-0 text-texto-secundario"
          />
        </div>
        <p className={cn(tipografia.cifra, 'text-tinta')}>{valor}</p>
        {detalle ? (
          <p className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
            {detalle}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="grid content-start gap-2">
      <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{titulo}</h2>
      <Card className="gap-0 overflow-hidden py-0">{children}</Card>
    </section>
  );
}

function textoDelta(actual: number, anterior: number, formatear: (abs: number) => string) {
  const diff = Number((actual - anterior).toFixed(2));
  if (diff === 0) return { texto: r.semana.igual, clase: 'text-texto-secundario' };
  if (diff > 0) return { texto: r.semana.arriba(formatear(diff)), clase: 'text-exito' };
  return { texto: r.semana.abajo(formatear(Math.abs(diff))), clase: 'text-error' };
}

function GraficoSemanal({
  serie,
  comparacion,
  fechaHoy,
}: {
  serie?: PuntoSerieSemanal[];
  comparacion?: ComparacionSemanaAnterior;
  fechaHoy: string;
}) {
  const [modo, setModo] = useState<'ingresos' | 'citas'>('ingresos');

  if (!serie || serie.length === 0) return null;

  const valores = serie.map((punto) =>
    modo === 'ingresos' ? Number(punto.ingresos) : punto.citas,
  );
  const maximo = Math.max(...valores, 1);

  const alto = 144;
  const margenArriba = 22;
  const margenAbajo = 26;
  const altoUtil = alto - margenArriba - margenAbajo;
  const anchoColumnaPct = 100 / serie.length;

  const deltaIngresos = comparacion
    ? textoDelta(
        Number(comparacion.ingresosActual),
        Number(comparacion.ingresosAnterior),
        (v) => `$${v.toFixed(2)}`,
      )
    : null;
  const deltaCitas = comparacion
    ? textoDelta(comparacion.citasActual, comparacion.citasAnterior, (v) => String(v))
    : null;
  const deltaOcupacion = comparacion
    ? textoDelta(comparacion.ocupacionActual, comparacion.ocupacionAnterior, (v) => `${v}%`)
    : null;

  return (
    <section aria-labelledby="titulo-semana" className="grid content-start gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="titulo-semana" className={cn(tipografia.subtitulo, 'text-tinta')}>
            {r.semana.titulo}
          </h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{r.semana.subtitulo}</p>
        </div>
        <div role="group" aria-label={r.semana.titulo} className="flex items-center gap-2">
          <Chip
            etiqueta={r.semana.ingresos}
            seleccionado={modo === 'ingresos'}
            alPresionar={() => setModo('ingresos')}
            data-testid="grafico-modo-ingresos"
          />
          <Chip
            etiqueta={r.semana.citas}
            seleccionado={modo === 'citas'}
            alPresionar={() => setModo('citas')}
            data-testid="grafico-modo-citas"
          />
        </div>
      </div>

      <Card data-testid="grafico-semanal" className="py-4">
        <CardContent className="grid gap-4">
          {comparacion ? (
            <div className="grid gap-3 border-b border-borde pb-4 sm:grid-cols-3">
              <div>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {r.semana.ingresos}
                </p>
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta tabular-nums')}>
                  ${comparacion.ingresosActual}
                </p>
                {deltaIngresos ? (
                  <p className={cn(tipografia.textoChico, 'tabular-nums', deltaIngresos.clase)}>
                    {deltaIngresos.texto}
                  </p>
                ) : null}
              </div>
              <div>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {r.semana.citas}
                </p>
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta tabular-nums')}>
                  {comparacion.citasActual}
                </p>
                {deltaCitas ? (
                  <p className={cn(tipografia.textoChico, 'tabular-nums', deltaCitas.clase)}>
                    {deltaCitas.texto}
                  </p>
                ) : null}
              </div>
              <div>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {r.semana.ocupacion}
                </p>
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta tabular-nums')}>
                  {comparacion.ocupacionActual}%
                </p>
                {deltaOcupacion ? (
                  <p className={cn(tipografia.textoChico, 'tabular-nums', deltaOcupacion.clase)}>
                    {deltaOcupacion.texto}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <svg
            width="100%"
            height={alto}
            role="img"
            aria-label={r.semana.etiquetaGrafico(
              modo === 'ingresos' ? r.semana.ingresos : r.semana.citas,
            )}
            className="block w-full overflow-visible"
          >
            <line
              x1="0%"
              y1={margenArriba + altoUtil}
              x2="100%"
              y2={margenArriba + altoUtil}
              stroke="var(--color-borde)"
              strokeWidth="1"
            />
            {serie.map((punto, indice) => {
              const valor = valores[indice] ?? 0;
              const altura = valor > 0 ? Math.max(4, (valor / maximo) * altoUtil) : 2;
              const y = margenArriba + altoUtil - altura;
              const esHoy = punto.fecha === fechaHoy;
              const dia = etiquetaDiaCorto(punto.fecha);
              const textoValor =
                modo === 'ingresos'
                  ? valor > 0
                    ? `$${Math.round(valor)}`
                    : ''
                  : valor > 0
                    ? String(valor)
                    : '';
              return (
                <svg
                  key={punto.fecha}
                  x={`${indice * anchoColumnaPct}%`}
                  y={0}
                  width={`${anchoColumnaPct}%`}
                  height={alto}
                  className="overflow-visible"
                >
                  <title>{`${dia} (${punto.fecha}): $${punto.ingresos} · ${punto.citas} citas · ${punto.ocupacion}%`}</title>
                  <rect
                    x="22%"
                    y={y}
                    width="56%"
                    height={altura}
                    rx={4}
                    fill={
                      esHoy
                        ? 'var(--color-primario)'
                        : valor > 0
                          ? 'var(--color-tinta)'
                          : 'var(--color-borde)'
                    }
                    fillOpacity={esHoy ? 1 : valor > 0 ? 0.78 : 0.6}
                  />
                  {textoValor ? (
                    <text
                      x="50%"
                      y={y - 6}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--color-texto-secundario)"
                    >
                      {textoValor}
                    </text>
                  ) : null}
                  <text
                    x="50%"
                    y={alto - 8}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight={esHoy ? '600' : '400'}
                    fill={esHoy ? 'var(--color-tinta)' : 'var(--color-texto-secundario)'}
                  >
                    {dia}
                  </text>
                </svg>
              );
            })}
          </svg>
        </CardContent>
      </Card>
    </section>
  );
}

function Metricas({ resumen, zonaHoraria }: { resumen: ResumenDia; zonaHoraria?: string }) {
  return (
    <div
      data-testid="resumen-disposicion"
      className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="grid gap-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-2">
          <Metrica
            icono={Calendar}
            etiqueta={r.metricas.citas}
            valor={String(resumen.citas.total)}
          />
          <Metrica
            icono={DollarSign}
            etiqueta={r.metricas.ingresos}
            valor={`$${resumen.ingresos}`}
            detalle={
              resumen.ingresosEsperados !== undefined
                ? r.metricas.esperado(resumen.ingresosEsperados)
                : undefined
            }
          />
          <Metrica icono={Gauge} etiqueta={r.metricas.ocupacion} valor={`${resumen.ocupacion}%`} />
          <Metrica
            icono={Clock}
            etiqueta={r.metricas.porAtender}
            valor={String(resumen.citas.porAtender)}
          />
        </div>
        <GraficoSemanal
          serie={resumen.serieSemanal}
          comparacion={resumen.comparacionSemanaAnterior}
          fechaHoy={resumen.fecha}
        />
        <Seccion titulo={r.avisos}>
          {resumen.avisos.length === 0 ? (
            <p className={cn(tipografia.cuerpo, 'px-4 py-3 text-texto-secundario')}>
              {r.sinAvisos}
            </p>
          ) : (
            <ul>
              {resumen.avisos.map((aviso, i) => (
                <FilaAviso
                  key={`${aviso.tipo}-${aviso.membresiaId ?? aviso.barberoId ?? i}`}
                  aviso={aviso}
                  primera={i === 0}
                />
              ))}
            </ul>
          )}
        </Seccion>
      </div>
      <Seccion titulo={r.proximas}>
        {resumen.proximas.length === 0 ? (
          <p className={cn(tipografia.cuerpo, 'px-4 py-3 text-texto-secundario')}>
            {r.sinProximas}
          </p>
        ) : (
          <ul>
            {resumen.proximas.slice(0, 5).map((cita, i) => (
              <li key={cita.id}>
                <FilaOpcion
                  primera={i === 0}
                  izquierda={
                    <span
                      className={cn(
                        tipografia.cuerpoFuerte,
                        'min-w-14 shrink-0 whitespace-nowrap text-tinta tabular-nums',
                      )}
                    >
                      {zonaHoraria
                        ? etiquetaProxima(cita.iniciaEn, resumen.fecha, zonaHoraria)
                        : ''}
                    </span>
                  }
                  etiqueta={cita.cliente.nombre ?? r.sinNombre}
                  descripcion={`${cita.servicio.nombre} · ${cita.barbero.nombreVisible}`}
                />
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
  );
}

// O4 (D-83, RN-PAU-B): fechaRegresoEn es informativa; si la barberia sigue pausada, avisa al
// propietario con boton directo para reactivar.
function TarjetaBarberiaPausada({
  barberiaId,
  fechaRegresoEn,
  zonaHoraria,
  vencida,
  primario,
}: {
  barberiaId: string;
  fechaRegresoEn: string | null;
  zonaHoraria?: string;
  vencida: boolean;
  primario: boolean;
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
            variant={primario ? 'default' : 'outline'}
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

// D-80: el propietario no usa la app; esta tarjeta le avisa de los bloqueos por aprobar.
function TarjetaPorAprobar({ total, primario }: { total: number; primario: boolean }) {
  if (total === 0) return null;
  return (
    <Card data-testid="tarjeta-por-aprobar" className="border-2 border-acento py-4">
      <CardContent className="flex flex-wrap items-center gap-3">
        <Clock3
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-6 shrink-0 text-acento-texto"
        />
        <div className="min-w-0 flex-1 basis-48">
          <h2 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
            {textos.panel.porAprobar(total)}
          </h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{r.porAprobarTexto}</p>
        </div>
        <Button asChild variant={primario ? 'default' : 'outline'}>
          <Link to="/horarios/cierres">{r.revisarBloqueos}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function AccionesResumen({ noLeidas }: { noLeidas: number }) {
  const { notificaciones, notificacionesSinLeer } = textos.panel;
  const etiqueta =
    noLeidas > 0 ? `${notificaciones}, ${notificacionesSinLeer(noLeidas)}` : notificaciones;
  return (
    <>
      <Button asChild variant="outline" size="icon" className="relative">
        <Link to="/notificaciones" aria-label={etiqueta} title={notificaciones}>
          <Bell aria-hidden="true" strokeWidth={1.75} className="size-5" />
          {noLeidas > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-0.5 right-0.5 inline-flex min-w-4 items-center justify-center rounded-total bg-primario px-1 text-xs leading-4 font-semibold text-sobre-primario"
            >
              {etiquetaContadorNotificaciones(noLeidas)}
            </span>
          ) : null}
        </Link>
      </Button>
      <SelectorTema />
    </>
  );
}

export function Resumen() {
  const { perfil } = useSesion();
  const { notificacionesNoLeidas } = useOutletContext<ContextoMarcoPanel>();
  const { barberiaId } = useBarberiaActiva();
  const navegar = useNavigate();
  const configuracion = useConfiguracion();
  const resumen = useResumen();
  const pendientesPorAprobar = usePendientes(barberiaId).data?.total ?? 0;
  const zonaHoraria = useBarberiaGestion().data?.zonaHoraria;
  const titulo = textos.inicio.saludo(perfil?.nombre ?? '');

  const reintentar = () => {
    void configuracion.refetch();
    void resumen.refetch();
  };

  let cuerpo: React.ReactNode;
  if (configuracion.isError || resumen.isError) {
    cuerpo = (
      <EstadoError mensaje={t.error} textoReintentar={t.reintentar} alReintentar={reintentar} />
    );
  } else if (!configuracion.data || !resumen.data || !barberiaId) {
    cuerpo = (
      <div className="grid gap-4" aria-hidden="true">
        <Skeleton className="h-28 w-full" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  } else {
    const publicada = configuracion.data.publicada;
    const pausada = !configuracion.data.visibleParaClientes;
    const pausaVencida = resumen.data.avisos.some((aviso) => aviso.tipo === 'BARBERIA_PAUSADA');
    const { progreso, pasos } = configuracion.data;
    const tieneAccionConfig =
      progreso.completos < progreso.total && pasos.some((paso) => paso.requerido && !paso.completo);
    // Un solo botón principal por pantalla (E4B.N): pausa vencida → configuración → por aprobar → vacío.
    const pausadaPrimario = pausada && pausaVencida;
    const porAprobarPrimario = !pausadaPrimario && !tieneAccionConfig && pendientesPorAprobar > 0;
    const vacioPrimario = !pausadaPrimario && !tieneAccionConfig && !porAprobarPrimario;
    const tieneActividadSemanal = resumen.data.serieSemanal?.some((dia) => dia.citas > 0) ?? false;
    cuerpo = (
      <>
        {pausada ? (
          <TarjetaBarberiaPausada
            barberiaId={barberiaId}
            fechaRegresoEn={configuracion.data.fechaRegresoEn}
            zonaHoraria={zonaHoraria}
            vencida={pausaVencida}
            primario={pausadaPrimario}
          />
        ) : null}
        <TarjetaPorAprobar total={pendientesPorAprobar} primario={porAprobarPrimario} />
        <TarjetaConfiguracion configuracion={configuracion.data} barberiaId={barberiaId} />
        {resumen.data.citas.total === 0 ? (
          <>
            <EstadoVacio
              icono={CalendarX}
              texto={r.vacio}
              textoAccion={publicada ? r.verHorarios : r.completarConfiguracion}
              alAccion={() => void navegar(publicada ? '/horarios' : '/configurar')}
              varianteAccion={vacioPrimario ? 'default' : 'outline'}
            />
            {tieneActividadSemanal ? (
              <GraficoSemanal
                serie={resumen.data.serieSemanal}
                comparacion={resumen.data.comparacionSemanaAnterior}
                fechaHoy={resumen.data.fecha}
              />
            ) : null}
            {resumen.data.avisos.length > 0 ? (
              <Seccion titulo={r.avisos}>
                <ul>
                  {resumen.data.avisos.map((aviso, i) => (
                    <FilaAviso
                      key={`${aviso.tipo}-${aviso.membresiaId ?? aviso.barberoId ?? i}`}
                      aviso={aviso}
                      primera={i === 0}
                    />
                  ))}
                </ul>
              </Seccion>
            ) : null}
          </>
        ) : (
          <Metricas resumen={resumen.data} zonaHoraria={zonaHoraria} />
        )}
      </>
    );
  }

  return (
    <Pagina
      titulo={titulo}
      ancho="ancho"
      acciones={<AccionesResumen noLeidas={notificacionesNoLeidas} />}
    >
      {cuerpo}
    </Pagina>
  );
}
