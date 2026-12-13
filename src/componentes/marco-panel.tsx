// Marco 2.0 del panel (D-10, panel-2.md Arquitectura de información, identidad-visual.md §10):
// menú de 240 px en escritorio, solo íconos con Tooltip en tablet y hoja lateral en móvil. La
// barbería activa (AUT-09) se cambia desde el conmutador. El ítem activo lleva fondo, barra y
// aria-current (no solo color).
import {
  CalendarDays,
  Check,
  ChevronsUpDown,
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
import { useState } from 'react';
import { type Blocker, NavLink, Outlet, useLocation } from 'react-router';

import { usePendientes } from '@/api/bloqueos';
import { useConfiguracion } from '@/api/panel';
import { ConfirmarSalida, useHayCambiosPendientes } from '@/componentes/barra-cambios';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/componentes/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/componentes/ui/tooltip';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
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

const GRUPOS: { titulo: string; enlaces: Enlace[] }[] = [
  {
    titulo: t.negocio,
    enlaces: [
      { ruta: '/resumen', texto: t.resumen, Icono: LayoutDashboard },
      { ruta: '/agenda', texto: t.agenda, Icono: CalendarDays },
      { ruta: '/resenas', texto: t.resenas, Icono: Star },
      { ruta: '/clientes-inactivos', texto: t.clientesInactivos, Icono: UserRoundX },
    ],
  },
  {
    titulo: t.configuracion,
    enlaces: [
      { ruta: '/barberia', texto: t.barberia, Icono: Store },
      { ruta: '/servicios', texto: t.servicios, Icono: Scissors },
      { ruta: '/horarios', texto: t.horarios, Icono: Clock },
      { ruta: '/equipo', texto: t.equipo, Icono: Users },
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
    <div>
      <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>{textos.marca.etiqueta}</p>
      <div className="mt-1 flex items-center gap-2">
        <img
          src="/icono-web-192.png"
          alt=""
          aria-hidden="true"
          width={32}
          height={32}
          className="size-8 shrink-0 rounded-chico"
        />
        <p className={cn(tipografia.titulo, 'text-tinta')}>{textos.marca.nombre}</p>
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
              'h-auto min-h-11 w-full justify-between py-2',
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
                      'flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-boton px-3 py-2 text-left text-tinta outline-none hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50',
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
}: {
  enlace: Enlace;
  compacto: boolean;
  alNavegar?: () => void;
  contador?: number;
}) {
  const { ruta, texto, Icono } = enlace;
  const etiquetaContador = contador > 0 ? textos.panel.porAprobar(contador) : null;
  const vinculo = (
    <NavLink
      to={ruta}
      aria-label={compacto ? [texto, etiquetaContador].filter(Boolean).join(', ') : undefined}
      onClick={alNavegar}
      className={({ isActive }) =>
        cn(
          tipografia.cuerpo,
          'relative flex min-h-11 items-center gap-3 rounded-boton px-3 text-texto-secundario outline-none transition-colors hover:bg-fondo hover:text-tinta focus-visible:ring-[3px] focus-visible:ring-ring/50',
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
            className={cn('size-5 shrink-0', isActive && 'text-primario')}
          />
          {compacto ? null : texto}
          {etiquetaContador ? (
            compacto ? (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 size-2 rounded-total bg-acento"
              />
            ) : (
              <span
                aria-label={etiquetaContador}
                className="ml-auto inline-flex min-w-5 items-center justify-center rounded-total bg-acento px-1.5 text-tinta"
              >
                <span aria-hidden="true">{contador}</span>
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
        <TooltipContent side="right">{texto}</TooltipContent>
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
  return (
    <>
      <Conmutador compacto={compacto} />
      <nav aria-label={t.menu} className="grid gap-5">
        {GRUPOS.map((grupo) => (
          <div key={grupo.titulo}>
            {compacto ? null : (
              <p
                className={cn(
                  tipografia.etiqueta,
                  'mb-1 flex items-center gap-2 px-3 text-texto-secundario',
                )}
              >
                {grupo.titulo}
                {grupo.titulo === t.configuracion && pendientes > 0 ? (
                  <span
                    aria-label={textos.configuracion.pendientes(pendientes)}
                    className="inline-flex min-w-5 items-center justify-center rounded-total bg-acento px-1.5 text-tinta"
                  >
                    <span aria-hidden="true">{pendientes}</span>
                  </span>
                ) : null}
              </p>
            )}
            <ul className="grid gap-1">
              {grupo.enlaces.map((enlace) => (
                <ItemMenu
                  key={enlace.ruta}
                  enlace={enlace}
                  compacto={compacto}
                  alNavegar={alNavegar}
                  contador={enlace.ruta === RUTA_CON_PENDIENTES ? porAprobar : 0}
                />
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="mt-auto grid gap-2 border-t border-borde pt-4">
        <ul>
          <ItemMenu enlace={PERFIL} compacto={compacto} alNavegar={alNavegar} />
        </ul>
        <BotonCerrarSesion soloIcono={compacto} />
      </div>
    </>
  );
}

export function MarcoPanel() {
  const modo = useModoMenu();
  const [hojaAbierta, setHojaAbierta] = useState(false);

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
            <SheetContent aria-describedby={undefined}>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <img
                    src="/icono-web-192.png"
                    alt=""
                    aria-hidden="true"
                    width={32}
                    height={32}
                    className="size-8 shrink-0 rounded-chico"
                  />
                  {textos.marca.nombre}
                </SheetTitle>
              </SheetHeader>
              <Menu compacto={false} alNavegar={() => setHojaAbierta(false)} />
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2">
            <img
              src="/icono-web-192.png"
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              className="size-8 shrink-0 rounded-chico"
            />
            <p className={cn(tipografia.subtitulo, 'text-tinta')}>{textos.marca.nombre}</p>
          </div>
        </header>
      ) : (
        <aside
          className={cn(
            'sticky top-0 flex h-dvh shrink-0 flex-col gap-6 border-r border-borde bg-superficie py-6',
            modo === 'completo' ? 'w-60 px-4' : 'w-16 px-2',
          )}
        >
          <Marca compacta={modo === 'iconos'} />
          <Menu compacto={modo === 'iconos'} />
        </aside>
      )}
      <main id="contenido" className="min-w-0 flex-1 px-5 py-8 md:px-8 md:py-10">
        <Outlet />
      </main>
    </div>
  );
}
