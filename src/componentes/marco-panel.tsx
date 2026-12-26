// Marco 2.0 del panel (D-10, panel-2.md Arquitectura de información, identidad-visual.md §10):
// menú de 240 px en escritorio, solo íconos con Tooltip en tablet y hoja lateral en móvil. La
// barbería activa (AUT-09) se cambia desde el conmutador. El ítem activo lleva fondo, barra y
// aria-current (no solo color).
import {
  ArrowRightLeft,
  CalendarDays,
  ChartColumn,
  CircleDollarSign,
  Check,
  ChevronsUpDown,
  ChevronDown,
  CircleUser,
  Clock,
  LayoutDashboard,
  type LucideIcon,
  Menu as IconoMenu,
  Scissors,
  SlidersHorizontal,
  Star,
  Store,
  UserRoundX,
  Users,
} from 'lucide-react';
import { useId, useState } from 'react';
import { type Blocker, Link, NavLink, Outlet, useLocation } from 'react-router';

import { usePendientes } from '@/api/bloqueos';
import { useContadorNotificaciones } from '@/api/notificaciones';
import { useMisTransferencias } from '@/api/propiedad';
import { useSuscripcion } from '@/api/suscripcion';
import { AvisoSuscripcion } from '@/pantallas/suscripcion';
import { useConfiguracion } from '@/api/panel';
import { ConfirmarSalida, useHayCambiosPendientes } from '@/componentes/barra-cambios';
import { AvisosConfiguracion } from '@/componentes/avisos-configuracion';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/componentes/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/componentes/ui/tooltip';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { etiquetaContadorNotificaciones } from '@/pantallas/notificaciones-utilidades';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import {
  leerAvisoTransferenciaAceptada,
  limpiarAvisoTransferenciaAceptada,
} from '@/sesion/verificacion-correo';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { useModoMenu } from '@/utilidades/usar-modo-menu';

const t = textos.panel;

interface Enlace {
  ruta: string;
  texto: string;
  Icono: LucideIcon;
}

// D-80: bloqueos de los barberos que esperan aprobación, junto a Horarios y cierres.
const RUTA_CON_PENDIENTES = '/horarios';

type GrupoMenu = 'negocio' | 'configuracion';

const GRUPOS: { clave: GrupoMenu; titulo: string; enlaces: Enlace[] }[] = [
  {
    clave: 'negocio',
    titulo: t.negocio,
    enlaces: [
      { ruta: '/resumen', texto: t.resumen, Icono: LayoutDashboard },
      { ruta: '/agenda', texto: t.agenda, Icono: CalendarDays },
      { ruta: '/estadisticas', texto: t.estadisticas, Icono: ChartColumn },
      { ruta: '/devoluciones', texto: textos.devoluciones.titulo, Icono: CircleDollarSign },
      { ruta: '/resenas', texto: t.resenas, Icono: Star },
      { ruta: '/clientes-inactivos', texto: t.clientesInactivos, Icono: UserRoundX },
    ],
  },
  {
    clave: 'configuracion',
    titulo: t.configuracion,
    enlaces: [
      { ruta: '/barberia', texto: t.barberia, Icono: Store },
      { ruta: '/servicios', texto: t.servicios, Icono: Scissors },
      { ruta: '/horarios', texto: t.horarios, Icono: Clock },
      { ruta: '/equipo', texto: t.equipo, Icono: Users },
      { ruta: '/suscripcion', texto: textos.suscripcion.titulo, Icono: CircleDollarSign },
      { ruta: '/reglas', texto: t.reglas, Icono: SlidersHorizontal },
    ],
  },
];

const PERFIL: Enlace = { ruta: '/perfil', texto: t.perfil, Icono: CircleUser };

function Marca({ compacta }: { compacta: boolean }) {
  if (compacta) {
    return (
      <div className="flex justify-center">
        <img
          src="/icono-web-192.png"
          alt=""
          aria-hidden="true"
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-chico"
        />
      </div>
    );
  }
  return (
    <div className="shrink-0">
      <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>{textos.marca.etiqueta}</p>
      <div className="mt-1.5">
        <WordmarkBarlis className="h-8" etiqueta={textos.marca.nombre} />
      </div>
    </div>
  );
}

function Conmutador({ compacto }: { compacto: boolean }) {
  const { propias, membresia, elegir } = useBarberiaActiva();
  const [abierto, setAbierto] = useState(false);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const hayCambios = useHayCambiosPendientes();
  const ubicacion = useLocation();
  const nombre = membresia?.barberia.nombre ?? '';

  const bloqueador: Blocker = {
    state: 'blocked',
    location: ubicacion,
    proceed: () => {
      if (pendiente) elegir(pendiente);
      setPendiente(null);
    },
    reset: () => setPendiente(null),
  };

  return (
    <>
      <Popover open={abierto} onOpenChange={setAbierto}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            title={nombre}
            className={cn(
              'h-auto min-h-9 w-full justify-between py-1.5',
              compacto && 'justify-center px-0',
            )}
            aria-label={compacto ? `${t.conmutador}: ${nombre}` : undefined}
          >
            <Store aria-hidden="true" strokeWidth={1.75} className="shrink-0" />
            {compacto ? null : (
              <>
                <span
                  className="line-clamp-2 flex-1 text-left leading-snug whitespace-normal"
                  data-testid="barberia-activa"
                >
                  {nombre}
                </span>
                <ChevronsUpDown aria-hidden="true" strokeWidth={1.75} className="shrink-0" />
              </>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-60 p-1">
          <ul aria-label={t.conmutador} className="grid gap-1">
            {propias.map((propia) => {
              const actual = propia.id === membresia?.id;
              return (
                <li key={propia.id}>
                  <button
                    type="button"
                    title={propia.barberia.nombre}
                    aria-current={actual ? 'true' : undefined}
                    className={cn(
                      tipografia.cuerpo,
                      'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-boton px-3 py-2 text-left text-tinta outline-none hover:bg-fondo focus-visible:ring-3 focus-visible:ring-ring/50',
                      actual && 'font-semibold',
                    )}
                    onClick={() => {
                      setAbierto(false);
                      if (actual) return;
                      // Cambiar de barbería no navega: useBlocker no avisa, se confirma aquí.
                      if (hayCambios) setPendiente(propia.id);
                      else elegir(propia.id);
                    }}
                  >
                    <span className="line-clamp-2 leading-snug">{propia.barberia.nombre}</span>
                    {actual ? (
                      <Check aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </PopoverContent>
      </Popover>
      {pendiente ? (
        <ConfirmarSalida
          bloqueador={bloqueador}
          titulo={textos.guardado.salirTitulo}
          descripcion={textos.guardado.salirDescripcion}
          textoQuedarse={textos.guardado.quedarse}
          textoSalir={textos.guardado.salir}
        />
      ) : null}
    </>
  );
}

function ItemMenu({
  enlace,
  compacto,
  alNavegar,
  contador = 0,
  etiquetaContador,
}: {
  enlace: Enlace;
  compacto: boolean;
  alNavegar?: () => void;
  contador?: number;
  etiquetaContador?: string | null;
}) {
  const { ruta, texto, Icono } = enlace;
  const mostrarContador = contador > 0 && Boolean(etiquetaContador);
  const textoNumero = etiquetaContadorNotificaciones(contador);
  const vinculo = (
    <NavLink
      to={ruta}
      aria-label={
        compacto || mostrarContador
          ? [texto, mostrarContador ? etiquetaContador : null].filter(Boolean).join(', ')
          : undefined
      }
      onClick={alNavegar}
      className={({ isActive }) =>
        cn(
          tipografia.cuerpo,
          'relative flex min-h-11 items-center gap-2.5 rounded-boton px-3 text-texto-secundario outline-none transition-colors hover:bg-fondo hover:text-tinta focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-9 [@media(min-height:56rem)]:min-h-11',
          compacto && 'justify-center px-0',
          isActive && 'bg-fondo font-semibold text-tinta',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive ? (
            <span
              aria-hidden="true"
              className="absolute inset-y-2 left-0 w-1 rounded-full bg-primario"
            />
          ) : null}
          <Icono
            aria-hidden="true"
            strokeWidth={1.75}
            className={cn('size-4 shrink-0', isActive && 'text-primario')}
          />
          {compacto ? null : texto}
          {mostrarContador ? (
            compacto ? (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 size-2 rounded-total bg-acento"
              />
            ) : (
              <span
                aria-hidden="true"
                className="ml-auto inline-flex min-w-5 items-center justify-center rounded-total bg-acento px-1.5 text-xs font-semibold text-velo"
              >
                {textoNumero}
              </span>
            )
          ) : null}
        </>
      )}
    </NavLink>
  );
  if (!compacto) return <li>{vinculo}</li>;
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>{vinculo}</TooltipTrigger>
        <TooltipContent side="right">
          {mostrarContador ? `${texto} (${textoNumero})` : texto}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

function Menu({ compacto, alNavegar }: { compacto: boolean; alNavegar?: () => void }) {
  // Misma consulta que Resumen y /configurar: pasos requeridos pendientes junto a Configuración.
  const { data } = useConfiguracion();
  const pendientes = data ? Math.max(0, data.progreso.total - data.progreso.completos) : 0;
  const { barberiaId } = useBarberiaActiva();
  const porAprobar = usePendientes(barberiaId).data?.total ?? 0;
  const idMenu = useId();
  const [plegados, setPlegados] = useState<Record<GrupoMenu, boolean>>(() => {
    try {
      return {
        negocio: localStorage.getItem('barberly.menu.negocio') === 'plegado',
        configuracion: localStorage.getItem('barberly.menu.configuracion') === 'plegado',
      };
    } catch {
      return { negocio: false, configuracion: false };
    }
  });
  function alternarGrupo(clave: GrupoMenu) {
    const plegado = !plegados[clave];
    setPlegados({ ...plegados, [clave]: plegado });
    try {
      localStorage.setItem(`barberly.menu.${clave}`, plegado ? 'plegado' : 'abierto');
    } catch {
      // El menú sigue siendo operable con almacenamiento bloqueado.
    }
  }

  return (
    <>
      <div className="shrink-0">
        <Conmutador compacto={compacto} />
      </div>
      <nav aria-label={t.menu} className="min-h-0 flex-1 overflow-y-auto">
        <div className="grid gap-2.5 [@media(min-height:56rem)]:gap-4">
          {GRUPOS.map((grupo) => (
            <div key={grupo.clave}>
              <button
                type="button"
                title={compacto ? grupo.titulo : undefined}
                aria-label={compacto ? grupo.titulo : undefined}
                aria-expanded={!plegados[grupo.clave]}
                aria-controls={`${idMenu}-${grupo.clave}`}
                onClick={() => alternarGrupo(grupo.clave)}
                className={cn(
                  tipografia.etiqueta,
                  'mb-0.5 flex min-h-8 w-full items-center gap-1 rounded-chico px-3 text-left text-texto-secundario hover:bg-fondo focus-visible:outline-2 focus-visible:outline-tinta md:min-h-7',
                  compacto && 'justify-center px-0',
                )}
              >
                {compacto ? null : <span>{grupo.titulo}</span>}
                {grupo.clave === 'configuracion' && pendientes > 0 && !compacto ? (
                  <>
                    <span className="sr-only">{textos.configuracion.pendientes(pendientes)}</span>
                    <span aria-hidden="true" className="rounded-total bg-acento px-1.5 text-velo">
                      {pendientes}
                    </span>
                  </>
                ) : null}
                <ChevronDown
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className={cn(
                    'size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-(--duracion-rapida)',
                    !compacto && 'ml-auto',
                    !plegados[grupo.clave] && 'rotate-180',
                  )}
                />
              </button>
              <ul
                id={`${idMenu}-${grupo.clave}`}
                className="space-y-1 md:space-y-0.5 [@media(min-height:56rem)]:space-y-1"
                hidden={plegados[grupo.clave]}
              >
                {grupo.enlaces.map((enlace) => {
                  const contador = enlace.ruta === RUTA_CON_PENDIENTES ? porAprobar : 0;
                  return (
                    <ItemMenu
                      key={enlace.ruta}
                      enlace={enlace}
                      compacto={compacto}
                      alNavegar={alNavegar}
                      contador={contador}
                      etiquetaContador={contador > 0 ? t.porAprobar(contador) : null}
                    />
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>
      <div className="mt-auto grid shrink-0 gap-1 border-t border-borde pt-2">
        <ul>
          <ItemMenu enlace={PERFIL} compacto={compacto} alNavegar={alNavegar} />
        </ul>
        <BotonCerrarSesion
          soloIcono={compacto}
          className="min-h-11 md:min-h-9 [@media(min-height:56rem)]:min-h-11"
        />
      </div>
    </>
  );
}

export interface ContextoMarcoPanel {
  notificacionesNoLeidas: number;
}

function AvisoTransferenciaAceptada({ barberiaId }: { barberiaId: string }) {
  const [nombre, setNombre] = useState<string | null>(() =>
    leerAvisoTransferenciaAceptada(barberiaId),
  );
  if (!nombre) return null;
  const tr = textos.transferenciasRecibidas;
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-acento/40 bg-superficie px-4 py-3"
    >
      <div className="grid gap-0.5">
        <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
          {tr.avisoPostAceptarTitulo(nombre)}
        </p>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {tr.avisoPostAceptarCuerpo}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant="outline">
          <Link
            to="/reglas"
            onClick={() => {
              limpiarAvisoTransferenciaAceptada(barberiaId);
              setNombre(null);
            }}
          >
            {tr.irAReglas}
          </Link>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => {
            limpiarAvisoTransferenciaAceptada(barberiaId);
            setNombre(null);
          }}
        >
          {tr.cerrarAviso}
        </Button>
      </div>
    </div>
  );
}

export function MarcoPanel() {
  const modo = useModoMenu();
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const { barberiaId } = useBarberiaActiva();
  const { noLeidas } = useContadorNotificaciones(barberiaId);
  const suscripcion = useSuscripcion(barberiaId);
  // Ajuste 4: quien ya es dueno de otra barberia ve un aviso no bloqueante si tiene una transferencia pendiente.
  const transferencias = useMisTransferencias(true);
  const pendientesTransferencia = transferencias.data ?? [];
  const primeraTransferencia = pendientesTransferencia[0];

  return (
    <div className={cn('min-h-dvh bg-fondo', modo !== 'movil' && 'flex')}>
      <a
        href="#contenido"
        className={cn(
          tipografia.cuerpo,
          'sr-only z-50 rounded-boton bg-superficie px-4 py-2 text-tinta focus:not-sr-only focus:fixed focus:top-2 focus:left-2',
        )}
      >
        {t.saltar}
      </a>
      {modo === 'movil' ? (
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-borde bg-superficie px-4 py-2">
          <Sheet open={hojaAbierta} onOpenChange={setHojaAbierta}>
            <SheetTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={t.abrirMenu}>
                <IconoMenu aria-hidden="true" strokeWidth={1.75} />
              </Button>
            </SheetTrigger>
            <SheetContent
              aria-describedby={undefined}
              className="flex h-dvh flex-col overflow-hidden"
            >
              <SheetHeader className="shrink-0">
                <SheetTitle className="flex items-center">
                  <WordmarkBarlis className="h-7" etiqueta={textos.marca.nombre} />
                </SheetTitle>
              </SheetHeader>
              <Menu compacto={false} alNavegar={() => setHojaAbierta(false)} />
            </SheetContent>
          </Sheet>
          <WordmarkBarlis className="h-7" etiqueta={textos.marca.nombre} />
        </header>
      ) : (
        <aside
          className={cn(
            'sticky top-0 flex h-dvh shrink-0 flex-col gap-2 overflow-hidden border-r border-borde bg-superficie py-3',
            modo === 'completo' ? 'w-60 px-4' : 'w-16 px-2',
          )}
        >
          <Marca compacta={modo === 'iconos'} />
          <Menu compacto={modo === 'iconos'} />
        </aside>
      )}
      <main id="contenido" className="min-w-0 flex-1 px-5 py-8 md:px-8 md:py-10">
        {primeraTransferencia ? (
          <div
            role="status"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-tarjeta border border-borde-secundario bg-superficie px-4 py-3"
          >
            <p className={cn(tipografia.textoChico, 'flex items-center gap-2 text-tinta')}>
              <ArrowRightLeft
                aria-hidden="true"
                strokeWidth={1.75}
                className="size-4 shrink-0 text-acento-texto"
              />
              {textos.transferenciasRecibidas.avisoPanelPendiente(
                pendientesTransferencia.length,
                primeraTransferencia.barberia.nombre,
              )}
            </p>
            <Button asChild size="sm" variant="outline">
              <Link to="/transferencias">{textos.transferenciasRecibidas.revisarSolicitud}</Link>
            </Button>
          </div>
        ) : null}
        {barberiaId ? (
          <AvisoTransferenciaAceptada key={`tr-${barberiaId}`} barberiaId={barberiaId} />
        ) : null}
        <AvisoSuscripcion datos={suscripcion.data} />
        {barberiaId ? (
          <AvisosConfiguracion
            key={barberiaId}
            barberiaId={barberiaId}
            consultarSuscripcion={suscripcion.refetch}
          />
        ) : null}
        <Outlet context={{ notificacionesNoLeidas: noLeidas } satisfies ContextoMarcoPanel} />
      </main>
    </div>
  );
}
