// Ruta /resumen (PNL-02, PNL-03, ADM-13): tarjeta "Configura tu barbería", métricas del día, avisos
// y próximas citas. Sin citas hoy no se muestran métricas en cero (estado vacío con acción).
import {
  Clock3,
  Calendar,
  CalendarClock,
  CalendarX,
  ChevronRight,
  Clock,
  DollarSign,
  Eye,
  Gauge,
  type LucideIcon,
  Rocket,
  UserPlus,
  UserRoundX,
} from 'lucide-react';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { usePendientes } from '@/api/bloqueos';
import type { AvisoResumen, ConfiguracionBarberia, ResumenDia } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { useConfiguracion, useResumen } from '@/api/panel';
import { BarraProgreso } from '@/componentes/barra-progreso';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { PREFIJO_VISIBLE_OCULTA } from '@/sesion/almacen-barberia-activa';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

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
  const { progreso, pasos, publicada } = configuracion;
  const completa = progreso.completos >= progreso.total;

  if (completa) {
    if (oculta) return null;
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
      <Card className="py-4">
        <CardContent className="flex flex-wrap items-center gap-3">
          <Eye aria-hidden="true" strokeWidth={1.75} className="size-6 shrink-0 text-exito" />
          <div className="min-w-0 flex-1 basis-48">
            <h2 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.visibleTitulo}</h2>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.visibleTexto}</p>
          </div>
          <Button type="button" variant="outline" onClick={cerrarAviso}>
            {t.entendido}
          </Button>
        </CardContent>
      </Card>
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
              'font-semibold text-texto-primario hover:underline',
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

const ICONO_AVISO: Record<AvisoResumen['tipo'], LucideIcon> = {
  INVITACION_PENDIENTE: UserPlus,
  BARBERO_SIN_HORARIO: CalendarClock,
  CITAS_SIN_CERRAR: Clock,
  CITAS_FUERA_DE_HORARIO: CalendarX,
  CLIENTES_INACTIVOS: UserRoundX,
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
  }
}

// Equipo para invitaciones y barberos sin horario; /clientes-inactivos para retencion (E4D.B).
function destinoAviso(aviso: AvisoResumen): string | null {
  if (aviso.tipo === 'INVITACION_PENDIENTE' || aviso.tipo === 'BARBERO_SIN_HORARIO') {
    return aviso.membresiaId ? `/equipo/${aviso.membresiaId}` : '/equipo';
  }
  if (aviso.tipo === 'CLIENTES_INACTIVOS') {
    return '/clientes-inactivos';
  }
  return null;
}

function FilaAviso({ aviso }: { aviso: AvisoResumen }) {
  const Icono = ICONO_AVISO[aviso.tipo];
  const destino = destinoAviso(aviso);
  const contenido = (
    <>
      <Icono aria-hidden="true" strokeWidth={1.75} className="size-5 shrink-0 text-aviso" />
      <span className={cn(tipografia.cuerpo, 'min-w-0 flex-1 text-tinta')}>
        {textoAviso(aviso)}
      </span>
      {destino ? (
        <ChevronRight
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-5 shrink-0 text-texto-secundario"
        />
      ) : null}
    </>
  );
  const clases = 'flex min-h-11 items-center gap-3 px-4 py-2';
  return (
    <li className="border-b border-borde last:border-b-0">
      {destino ? (
        <Link
          to={destino}
          className={cn(
            clases,
            'transition-colors duration-(--duracion-rapida) ease-(--curva-salida) hover:bg-fondo',
          )}
        >
          {contenido}
        </Link>
      ) : (
        <div className={clases}>{contenido}</div>
      )}
    </li>
  );
}

function Metrica({
  etiqueta,
  valor,
  icono: Icono,
}: {
  etiqueta: string;
  valor: string;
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
          />
          <Metrica icono={Gauge} etiqueta={r.metricas.ocupacion} valor={`${resumen.ocupacion}%`} />
          <Metrica
            icono={Clock}
            etiqueta={r.metricas.porAtender}
            valor={String(resumen.citas.porAtender)}
          />
        </div>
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
            {resumen.proximas.slice(0, 5).map((cita) => (
              <li
                key={cita.id}
                className="flex items-center gap-3 border-b border-borde px-4 py-3 last:border-b-0"
              >
                <span
                  className={cn(
                    tipografia.cuerpoFuerte,
                    'min-w-14 shrink-0 whitespace-nowrap tabular-nums text-tinta',
                  )}
                >
                  {zonaHoraria ? etiquetaProxima(cita.iniciaEn, resumen.fecha, zonaHoraria) : ''}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn(tipografia.cuerpo, 'block truncate text-tinta')}>
                    {cita.cliente.nombre ?? r.sinNombre}
                  </span>
                  <span
                    className={cn(tipografia.textoChico, 'block truncate text-texto-secundario')}
                  >
                    {cita.servicio.nombre} · {cita.barbero.nombreVisible}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Seccion>
    </div>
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

export function Resumen() {
  const { perfil } = useSesion();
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
    const { progreso, pasos } = configuracion.data;
    const tieneAccionConfig =
      progreso.completos < progreso.total && pasos.some((paso) => paso.requerido && !paso.completo);
    // Un solo botón principal por pantalla (E4B.N): prioridad configuración → por aprobar → vacío.
    const porAprobarPrimario = !tieneAccionConfig && pendientesPorAprobar > 0;
    const vacioPrimario = !tieneAccionConfig && !porAprobarPrimario;
    cuerpo = (
      <>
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
            {resumen.data.avisos.length > 0 ? (
              <Seccion titulo={r.avisos}>
                <ul>
                  {resumen.data.avisos.map((aviso, i) => (
                    <FilaAviso
                      key={`${aviso.tipo}-${aviso.membresiaId ?? aviso.barberoId ?? i}`}
                      aviso={aviso}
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
    <Pagina titulo={titulo} ancho="ancho">
      {cuerpo}
    </Pagina>
  );
}
