// Ruta /notificaciones (E4D.I, O3, AUT-09, D-84): bandeja de notificaciones de la barberia activa.
// Agrupa en Hoy, Esta semana y Anteriores en la zona horaria de la barberia, permite marcar una o
// todas como leidas, cargar mas con cursor y abrir la pantalla relacionada al tocar cada aviso.
import {
  Bell,
  CalendarX,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  CircleDollarSign,
  EyeOff,
  Flag,
  type LucideIcon,
  Scissors,
  Sparkles,
  Star,
} from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import type { NotificacionUsuario } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import {
  useMarcarNotificacionLeida,
  useMarcarTodasNotificacionesLeidas,
  useNotificacionesBarberia,
} from '@/api/notificaciones';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import {
  agruparNotificacionesPanel,
  destinoNotificacionPanel,
  formatearHoraNotificacionPanel,
} from './notificaciones-utilidades';

const t = textos.notificaciones;
const ZONA_RESPALDO = 'America/Guayaquil';

const ICONO_POR_TIPO: Record<string, LucideIcon> = {
  BLOQUEO_POR_APROBAR: Clock,
  BLOQUEO_CREADO: Clock,
  CITAS_SIN_CERRAR: Clock,
  CITA_CANCELADA: CalendarX,
  CITA_SERVICIO_CAMBIADO: Scissors,
  NUEVA_RESENA: Star,
  RESENA_REPORTADA: Flag,
  BARBERIA_PAUSADA: EyeOff,
  RESUMEN_SEMANAL: Sparkles,
  DEVOLUCION_ANTICIPO: CircleDollarSign,
  SUSCRIPCION: CircleDollarSign,
};

function Esqueleto() {
  return (
    <div className="grid gap-3" role="status" aria-label={t.cargando}>
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-20 w-full" />
    </div>
  );
}

interface PropsFila {
  item: NotificacionUsuario;
  zona: string;
  alAbrir: (item: NotificacionUsuario) => void;
  alMarcarLeida: (id: string) => void;
  marcando: boolean;
}

function FilaNotificacion({ item, zona, alAbrir, alMarcarLeida, marcando }: PropsFila) {
  const Icono = ICONO_POR_TIPO[item.tipo] ?? Bell;
  const sinLeer = item.leidaEn === null;
  const hora = formatearHoraNotificacionPanel(item.creadoEn, zona);
  const tieneDestino = destinoNotificacionPanel(item) !== null;

  return (
    <li
      className={cn(
        'flex items-stretch gap-2 rounded-tarjeta border border-borde bg-superficie transition-colors',
        sinLeer && 'border-l-4 border-l-primario bg-superficie',
      )}
    >
      <button
        type="button"
        onClick={() => alAbrir(item)}
        className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-start gap-3 px-4 py-3 text-left outline-none hover:bg-fondo/60 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-total',
            sinLeer ? 'bg-primario/10 text-primario' : 'bg-fondo text-texto-secundario',
          )}
        >
          <Icono strokeWidth={1.75} className="size-4" />
        </span>
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                tipografia.cuerpo,
                'text-tinta',
                sinLeer ? 'font-semibold' : 'font-medium',
              )}
            >
              {item.titulo}
            </span>
            {sinLeer ? (
              <span className="inline-flex items-center gap-1 rounded-total bg-primario/10 px-2 py-0.5 text-xs font-medium text-tinta">
                <span aria-hidden="true" className="size-1.5 rounded-total bg-primario" />
                {t.noLeidaEtiqueta}
              </span>
            ) : null}
          </span>
          <span className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{item.cuerpo}</span>
          {hora ? (
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{hora}</span>
          ) : null}
        </span>
        {tieneDestino ? (
          <ChevronRight
            aria-hidden="true"
            strokeWidth={1.75}
            className="mt-2 size-4 shrink-0 text-texto-secundario"
          />
        ) : null}
      </button>
      {sinLeer ? (
        <div className="flex shrink-0 items-center pr-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={marcando}
            aria-label={`${t.marcarLeida}: ${item.titulo}`}
            onClick={() => alMarcarLeida(item.id)}
            className="min-h-11"
          >
            <Check aria-hidden="true" strokeWidth={1.75} className="size-4" />
            <span className="hidden sm:inline">{t.marcarLeida}</span>
          </Button>
        </div>
      ) : null}
    </li>
  );
}

export function Notificaciones() {
  const { barberiaId } = useBarberiaActiva();
  const navegar = useNavigate();
  const barberia = useBarberiaGestion();
  const zona = barberia.data?.zonaHoraria ?? ZONA_RESPALDO;

  const consulta = useNotificacionesBarberia(barberiaId);
  const marcarUna = useMarcarNotificacionLeida(barberiaId ?? '');
  const marcarTodas = useMarcarTodasNotificacionesLeidas(barberiaId ?? '');

  const notificaciones = useMemo(() => {
    const vistas = new Set<string>();
    const lista: NotificacionUsuario[] = [];
    for (const pagina of consulta.data?.pages ?? []) {
      for (const item of pagina.datos) {
        if (vistas.has(item.id)) continue;
        vistas.add(item.id);
        lista.push(item);
      }
    }
    return lista;
  }, [consulta.data]);

  const secciones = useMemo(
    () => agruparNotificacionesPanel(notificaciones, zona),
    [notificaciones, zona],
  );

  const noLeidas = consulta.data?.pages[0]?.meta.noLeidas ?? 0;
  const hayNoLeidas = noLeidas > 0 || notificaciones.some((item) => item.leidaEn === null);

  const alMarcarLeida = (id: string) => {
    marcarUna.mutate(id, {
      onError: () => toast.error(t.errorMarcar),
    });
  };

  const alAbrir = (item: NotificacionUsuario) => {
    if (item.leidaEn === null) {
      marcarUna.mutate(item.id);
    }
    const destino = destinoNotificacionPanel(item);
    if (destino) void navegar(destino);
  };

  const alMarcarTodas = () => {
    marcarTodas.mutate(undefined, {
      onSuccess: () => toast.success(t.todasMarcadas),
      onError: () => toast.error(t.errorMarcar),
    });
  };

  const acciones = hayNoLeidas ? (
    <Button
      type="button"
      variant="outline"
      disabled={marcarTodas.isPending}
      onClick={alMarcarTodas}
      className="min-h-11"
    >
      <CheckCheck aria-hidden="true" strokeWidth={1.75} className="size-4" />
      {marcarTodas.isPending ? t.marcandoTodas : t.marcarTodas}
    </Button>
  ) : undefined;

  let cuerpo: React.ReactNode;
  if (!barberiaId || consulta.isError) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => {
          void consulta.refetch();
        }}
      />
    );
  } else if (consulta.isPending) {
    cuerpo = <Esqueleto />;
  } else if (notificaciones.length === 0) {
    cuerpo = <EstadoVacio icono={Bell} texto={t.vacioTitulo} />;
  } else {
    cuerpo = (
      <div className="grid gap-6">
        {secciones.map((seccion) => (
          <section
            key={seccion.clave}
            aria-labelledby={`grupo-${seccion.clave}`}
            className="grid gap-2"
          >
            <h2
              id={`grupo-${seccion.clave}`}
              className={cn(tipografia.etiqueta, 'text-texto-secundario')}
            >
              {t.grupos[seccion.clave]}
            </h2>
            <ul className="grid gap-2">
              {seccion.elementos.map((item) => (
                <FilaNotificacion
                  key={item.id}
                  item={item}
                  zona={zona}
                  alAbrir={alAbrir}
                  alMarcarLeida={alMarcarLeida}
                  marcando={marcarUna.isPending}
                />
              ))}
            </ul>
          </section>
        ))}
        {consulta.hasNextPage ? (
          <div className="flex justify-center">
            <Button
              type="button"
              variant="outline"
              disabled={consulta.isFetchingNextPage}
              onClick={() => {
                void consulta.fetchNextPage();
              }}
              className="min-h-11"
            >
              {consulta.isFetchingNextPage ? t.cargandoMas : t.cargarMas}
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Pagina titulo={t.titulo} acciones={acciones}>
      {cuerpo}
    </Pagina>
  );
}
