// /tablero (E4D.G, T10.33, AGE-01, PNL-01, D-57, D-82): tablero para TV / tablet del local.
// - Solo PROPIETARIO con barbería activa, fuera de MarcoPanel y sin navegación al resto del panel
//   (únicamente "Salir del modo TV" hacia /agenda, ajuste B de D-82).
// - Siempre en tema oscuro mediante contenedor local [data-tema='oscuro'].
// - Reutiliza GET /barberias/:id/agenda?fecha=<hoy>, refresca cada 30 s, tolera cortes de red
//   manteniendo los últimos datos, solicita Wake Lock y oculta teléfonos, notas, correos y marcas.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarClock, LogOut, Maximize2, Minimize2, WifiOff } from 'lucide-react';
import { DateTime } from 'luxon';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';

import { claveAgenda, obtenerAgenda } from '@/api/citas';
import { type CitaAgenda, formatearNombreCorto } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { marcarTableroActivo } from '@/sesion/inactividad';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { horaLocal } from './agenda-utilidades';

const t = textos.tableroTv;
const INTERVALO_REFRESCO_MS = 30_000;

type EstadoTurnoTv = 'EN_CURSO' | 'SIGUIENTE' | 'MAS_TARDE';

interface TurnoTv {
  id: string;
  horaInicio: string;
  clienteCorto: string;
  servicio: string;
  estadoTv: EstadoTurnoTv;
}

interface ColumnaBarberoTv {
  id: string;
  nombre: string;
  turnos: TurnoTv[];
}

interface SentinelWakeLock {
  release: () => Promise<void>;
}

interface NavigatorConWakeLock {
  wakeLock?: {
    request: (tipo: 'screen') => Promise<SentinelWakeLock>;
  };
}

const VARIANTE_ESTADO_TV: Record<EstadoTurnoTv, 'exito' | 'acento' | 'neutra'> = {
  EN_CURSO: 'exito',
  SIGUIENTE: 'acento',
  MAS_TARDE: 'neutra',
};

function useMantenerPantallaEncendida() {
  useEffect(() => {
    const nav =
      typeof navigator !== 'undefined' ? (navigator as unknown as NavigatorConWakeLock) : null;
    if (!nav?.wakeLock?.request) return undefined;

    let activo = true;
    let centinela: SentinelWakeLock | null = null;

    const solicitar = async () => {
      if (!activo || document.visibilityState !== 'visible') return;
      try {
        centinela = await nav.wakeLock!.request('screen');
      } catch {
        // Algunos navegadores o políticas de energía rechazan Wake Lock sin afectar el tablero.
      }
    };

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        void solicitar();
      }
    };

    void solicitar();
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      activo = false;
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      if (centinela) {
        void centinela.release().catch(() => {});
        centinela = null;
      }
    };
  }, []);
}

function esCitaActivaTv(cita: CitaAgenda, ahoraMs: number): boolean {
  if (cita.estado !== 'CONFIRMADA' && cita.estado !== 'PENDIENTE') return false;
  const finMs = Date.parse(cita.terminaEn);
  if (Number.isNaN(finMs)) return false;
  return finMs > ahoraMs;
}

function clasificarTurnosBarbero(
  citas: readonly CitaAgenda[],
  zona: string,
  ahoraMs: number,
): TurnoTv[] {
  const activas = citas
    .filter((c) => esCitaActivaTv(c, ahoraMs))
    .sort((a, b) => Date.parse(a.iniciaEn) - Date.parse(b.iniciaEn));

  let siguienteAsignado = false;
  return activas.map((cita) => {
    const inicioMs = Date.parse(cita.iniciaEn);
    const finMs = Date.parse(cita.terminaEn);
    let estadoTv: EstadoTurnoTv;
    if (inicioMs <= ahoraMs && ahoraMs < finMs) {
      estadoTv = 'EN_CURSO';
    } else if (!siguienteAsignado) {
      siguienteAsignado = true;
      estadoTv = 'SIGUIENTE';
    } else {
      estadoTv = 'MAS_TARDE';
    }

    const clienteCorto = cita.cliente.nombre
      ? formatearNombreCorto(cita.cliente.nombre) || t.sinNombre
      : t.sinNombre;

    return {
      id: cita.id,
      horaInicio: horaLocal(cita.iniciaEn, zona),
      clienteCorto,
      servicio: cita.servicio.nombre,
      estadoTv,
    };
  });
}

function horaActualLocal(ahoraMs: number, zona: string): string {
  const dt = DateTime.fromMillis(ahoraMs, { zone: zona });
  return dt.isValid ? dt.toFormat('HH:mm') : '';
}

export function TableroTv() {
  useMantenerPantallaEncendida();

  const { barberiaId, membresia } = useBarberiaActiva();
  const barberia = useBarberiaGestion();
  const personal = usePersonal();
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());
  const [enPantallaCompleta, setEnPantallaCompleta] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );

  useEffect(() => marcarTableroActivo(), []);

  useEffect(() => {
    const intervalo = window.setInterval(() => setAhoraMs(Date.now()), INTERVALO_REFRESCO_MS);
    return () => window.clearInterval(intervalo);
  }, []);

  useEffect(() => {
    const alCambiar = () => setEnPantallaCompleta(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', alCambiar);
    return () => document.removeEventListener('fullscreenchange', alCambiar);
  }, []);

  const zona = barberia.data?.zonaHoraria ?? 'America/Guayaquil';
  const hoy = DateTime.fromMillis(ahoraMs, { zone: zona }).toFormat('yyyy-MM-dd');
  const nombreBarberia = barberia.data?.nombre ?? membresia?.barberia.nombre ?? textos.marca.nombre;

  const agenda = useQuery({
    queryKey: claveAgenda(barberiaId ?? '', { fecha: hoy }),
    queryFn: ({ signal }) => obtenerAgenda(barberiaId!, { fecha: hoy }, signal),
    enabled: barberiaId !== null,
    staleTime: 0,
    refetchInterval: INTERVALO_REFRESCO_MS,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });

  const columnas = useMemo<ColumnaBarberoTv[]>(() => {
    const citasHoy = agenda.data?.dias.find((d) => d.fecha === hoy)?.citas ?? [];
    const mapaBarberos = new Map<string, string>();

    for (const p of personal.data?.datos ?? []) {
      if (p.estado === 'ACTIVO' && p.barbero) {
        mapaBarberos.set(p.barbero.id, p.barbero.nombreVisible);
      }
    }
    for (const cita of citasHoy) {
      if (!mapaBarberos.has(cita.barbero.id)) {
        mapaBarberos.set(cita.barbero.id, cita.barbero.nombreVisible);
      }
    }

    return [...mapaBarberos.entries()].map(([id, nombre]) => ({
      id,
      nombre,
      turnos: clasificarTurnosBarbero(
        citasHoy.filter((c) => c.barbero.id === id),
        zona,
        ahoraMs,
      ),
    }));
  }, [agenda.data, hoy, personal.data, zona, ahoraMs]);

  const totalTurnos = columnas.reduce((acc, col) => acc + col.turnos.length, 0);
  const horaActualizado =
    agenda.dataUpdatedAt > 0 ? horaActualLocal(agenda.dataUpdatedAt, zona) : null;
  const relojLocal = horaActualLocal(ahoraMs, zona);
  const soportaPantallaCompleta =
    typeof document !== 'undefined' &&
    typeof document.documentElement?.requestFullscreen === 'function';

  const alternarPantallaCompleta = () => {
    if (!soportaPantallaCompleta) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  let cuerpo: React.ReactNode;
  if (!agenda.data && agenda.isError) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void agenda.refetch()}
      />
    );
  } else if (!agenda.data) {
    cuerpo = (
      <div
        role="status"
        aria-label={t.cargando}
        className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-72 w-full rounded-tarjeta" />
        ))}
      </div>
    );
  } else if (columnas.length === 0) {
    cuerpo = <EstadoVacio icono={CalendarClock} texto={t.sinBarberos} />;
  } else if (totalTurnos === 0) {
    cuerpo = <EstadoVacio icono={CalendarClock} texto={t.sinTurnosHoy} />;
  } else {
    cuerpo = (
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" data-testid="tablero-columnas">
        {columnas.map((columna) => (
          <Card key={columna.id} data-testid={`columna-tv-${columna.id}`} className="py-5">
            <CardHeader className="border-b border-borde pb-4">
              <CardTitle className={cn(tipografia.titulo, 'truncate text-tinta')}>
                {columna.nombre}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {columna.turnos.length === 0 ? (
                <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
                  {t.sinTurnosBarbero}
                </p>
              ) : (
                <ol className="grid gap-3">
                  {columna.turnos.map((turno) => (
                    <li
                      key={turno.id}
                      data-testid={`turno-tv-${turno.id}`}
                      className={cn(
                        'flex items-center justify-between gap-4 rounded-chico border px-4 py-3',
                        turno.estadoTv === 'EN_CURSO'
                          ? 'border-exito/50 bg-fondo'
                          : turno.estadoTv === 'SIGUIENTE'
                            ? 'border-acento/50 bg-fondo'
                            : 'border-borde bg-fondo/60',
                      )}
                    >
                      <div className="flex min-w-0 items-baseline gap-4">
                        <span className={cn(tipografia.cifra, 'shrink-0 text-tinta tabular-nums')}>
                          {turno.horaInicio}
                        </span>
                        <div className="min-w-0">
                          <p className={cn(tipografia.subtitulo, 'truncate text-tinta')}>
                            {turno.clienteCorto}
                          </p>
                          <p className={cn(tipografia.cuerpo, 'truncate text-texto-secundario')}>
                            {turno.servicio}
                          </p>
                        </div>
                      </div>
                      <Badge variant={VARIANTE_ESTADO_TV[turno.estadoTv]} className="shrink-0">
                        {t.estados[turno.estadoTv]}
                      </Badge>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div
      data-tema="oscuro"
      data-testid="tablero-tv"
      className="flex min-h-dvh flex-col bg-fondo text-tinta"
    >
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-borde bg-superficie px-6 py-4">
        <div className="flex flex-wrap items-center gap-4">
          <WordmarkBarlis className="h-8" />
          <div className="h-6 w-px bg-borde" aria-hidden="true" />
          <div>
            <h1 className={cn(tipografia.subtitulo, 'text-tinta')}>{nombreBarberia}</h1>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.titulo}
              {horaActualizado ? ` · ${t.actualizado(horaActualizado)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {relojLocal ? (
            <span
              className={cn(tipografia.cifra, 'text-tinta tabular-nums')}
              aria-label={relojLocal}
              data-testid="reloj-tv"
            >
              {relojLocal}
            </span>
          ) : null}

          {soportaPantallaCompleta ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={alternarPantallaCompleta}
              aria-label={enPantallaCompleta ? t.salirPantallaCompleta : t.pantallaCompleta}
            >
              {enPantallaCompleta ? (
                <Minimize2 aria-hidden="true" strokeWidth={1.75} className="size-4" />
              ) : (
                <Maximize2 aria-hidden="true" strokeWidth={1.75} className="size-4" />
              )}
            </Button>
          ) : null}

          <Button asChild variant="outline" size="sm" data-testid="salir-modo-tv">
            <Link to="/agenda">
              <LogOut aria-hidden="true" strokeWidth={1.75} className="size-4" />
              {t.salir}
            </Link>
          </Button>
        </div>
      </header>

      {agenda.isError && agenda.data ? (
        <div
          role="status"
          data-testid="aviso-sin-conexion-tv"
          className="flex items-center justify-center gap-2 border-b border-aviso/40 bg-aviso/10 px-6 py-2 text-aviso"
        >
          <WifiOff aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
          <span className={tipografia.textoChico}>{t.sinConexion(horaActualizado)}</span>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-7xl flex-1 p-6">{cuerpo}</main>
    </div>
  );
}
