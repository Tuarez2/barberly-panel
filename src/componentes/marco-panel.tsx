// Marco 2.0 del panel (D-10, D-155, panel-2.md Arquitectura de información, identidad-visual.md §10):
// menú plano de 6 secciones desde secciones-panel.ts, plegable desde 1024 px, solo íconos con
// Tooltip de 768 a 1023 px y hoja lateral en móvil; cuenta abajo; campana en todas las pantallas;
// barra de pestañas persistente para secciones con pestañas.
import {
  ArrowRightLeft,
  Check,
  ChevronsUpDown,
  Menu as IconoMenu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { type Blocker, Link, Outlet, useLocation } from 'react-router';

import { usePendientes } from '@/api/bloqueos';
import { useContadorNotificaciones } from '@/api/notificaciones';
import { useConfiguracion } from '@/api/panel';
import { useMisTransferencias } from '@/api/propiedad';
import { useSuscripcion } from '@/api/suscripcion';
import { AvisosConfiguracion } from '@/componentes/avisos-configuracion';
import { ConfirmarSalida, useHayCambiosPendientes } from '@/componentes/barra-cambios';
import { BotonCampana } from '@/componentes/boton-campana';
import { EncabezadoSeccion } from '@/componentes/encabezado-seccion';
import { MenuCuenta } from '@/componentes/menu-cuenta';
import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/componentes/ui/sheet';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/componentes/ui/tooltip';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import {
  establecerMenuPlegado,
  leerMenuPlegadoAlmacen,
  limpiarClavesMenuAnteriores,
} from '@/navegacion/estado-menu';
import {
  type IdSeccionPanel,
  resolverRutaPanel,
  SECCIONES_PANEL,
  type SeccionPanel,
} from '@/navegacion/secciones-panel';
import { etiquetaContadorNotificaciones } from '@/pantallas/notificaciones-utilidades';
import { AvisoSuscripcion } from '@/pantallas/suscripcion';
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
    <div className="min-w-0 shrink-0">
      <WordmarkBarlis className="h-7" etiqueta={textos.marca.nombre} />
    </div>
  );
}

function inicialBarberia(nombre: string): string {
  const primera = Array.from(nombre.trim())[0];
  return primera ? primera.toUpperCase() : '?';
}

function InsigniaBarberia({ nombre }: { nombre: string }) {
  return (
    <span
      aria-hidden="true"
      data-testid="inicial-barberia"
      className={cn(
        tipografia.textoChico,
        'inline-flex size-6 shrink-0 items-center justify-center rounded-chico border border-borde bg-fondo font-semibold text-tinta',
      )}
    >
      {inicialBarberia(nombre)}
    </span>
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

  // D-155 y D-156: con una sola barbería muestra el nombre sin flecha ni desplegable; con la
  // inicial de la barbería (abierto y plegado) en lugar de repetir el ícono de Mi barbería.
  if (propias.length <= 1) {
    const vista = (
      <div
        title={nombre}
        className={cn(
          'flex min-h-9 w-full items-center gap-2 rounded-boton border border-borde bg-fondo/50 py-1.5 text-tinta',
          compacto ? 'justify-center px-0' : 'px-2.5',
        )}
      >
        <InsigniaBarberia nombre={nombre} />
        {compacto ? (
          <span className="sr-only" data-testid="barberia-activa">
            {nombre}
          </span>
        ) : (
          <span
            className={cn(
              tipografia.textoChico,
              'line-clamp-2 flex-1 text-left leading-snug font-medium whitespace-normal',
            )}
            data-testid="barberia-activa"
          >
            {nombre}
          </span>
        )}
      </div>
    );
    if (!compacto) return vista;
    return (
      <Tooltip>
        <TooltipTrigger asChild>{vista}</TooltipTrigger>
        <TooltipContent side="right">{nombre}</TooltipContent>
      </Tooltip>
    );
  }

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
              compacto ? 'justify-center px-0' : 'px-2.5',
            )}
            aria-label={compacto ? `${t.conmutador}: ${nombre}` : undefined}
          >
            <InsigniaBarberia nombre={nombre} />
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
  seccion,
  activa,
  compacto,
  alNavegar,
  contador = 0,
  etiquetaContador,
}: {
  seccion: SeccionPanel;
  activa: boolean;
  compacto: boolean;
  alNavegar?: () => void;
  contador?: number;
  etiquetaContador?: string | null;
}) {
  const { ruta, titulo, icono: Icono } = seccion;
  const mostrarContador = contador > 0 && Boolean(etiquetaContador);
  const textoNumero = etiquetaContadorNotificaciones(contador);
  const vinculo = (
    <Link
      to={ruta}
      aria-current={activa ? 'page' : undefined}
      aria-label={
        compacto || mostrarContador
          ? [titulo, mostrarContador ? etiquetaContador : null].filter(Boolean).join(', ')
          : undefined
      }
      onClick={alNavegar}
      className={cn(
        tipografia.cuerpo,
        'relative flex min-h-11 items-center gap-2.5 overflow-hidden rounded-boton px-3 text-texto-secundario outline-none transition-colors hover:bg-fondo hover:text-tinta focus-visible:ring-3 focus-visible:ring-ring/50 md:min-h-10',
        compacto && 'justify-center px-0',
        activa && 'bg-fondo font-semibold text-tinta',
      )}
    >
      {activa ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-2 left-0 w-1 rounded-full bg-primario"
        />
      ) : null}
      <Icono
        aria-hidden="true"
        strokeWidth={1.75}
        className={cn('size-4 shrink-0', activa && 'text-primario')}
      />
      {compacto ? null : <span className="truncate whitespace-nowrap">{titulo}</span>}
      {mostrarContador ? (
        compacto ? (
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 size-2 rounded-total bg-acento"
          />
        ) : (
          <span
            aria-hidden="true"
            className="ml-auto inline-flex min-w-5 shrink-0 items-center justify-center rounded-total bg-acento px-1.5 text-xs font-semibold text-velo"
          >
            {textoNumero}
          </span>
        )
      ) : null}
    </Link>
  );
  if (!compacto) return <li>{vinculo}</li>;
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>{vinculo}</TooltipTrigger>
        <TooltipContent side="right">
          {mostrarContador ? `${titulo} (${textoNumero})` : titulo}
        </TooltipContent>
      </Tooltip>
    </li>
  );
}

function Menu({
  idNav,
  compacto,
  enHojaMovil = false,
  seccionActivaId,
  cuentaActiva,
  pendientes,
  porAprobar,
  alNavegar,
}: {
  idNav: string;
  compacto: boolean;
  enHojaMovil?: boolean;
  seccionActivaId: IdSeccionPanel | null;
  cuentaActiva: boolean;
  pendientes: number;
  porAprobar: number;
  alNavegar?: () => void;
}) {
  return (
    <>
      <div className="shrink-0">
        <Conmutador compacto={compacto} />
      </div>
      <nav
        id={idNav}
        aria-label={t.menu}
        className={cn('min-h-0 flex-1', enHojaMovil ? 'overflow-y-auto' : 'overflow-y-auto')}
      >
        <ul className="space-y-1">
          {SECCIONES_PANEL.map((seccion) => {
            const contador =
              seccion.id === 'resumen' ? pendientes : seccion.id === 'mi-barberia' ? porAprobar : 0;
            const etiquetaContador =
              seccion.id === 'resumen' && pendientes > 0
                ? textos.configuracion.pendientes(pendientes)
                : seccion.id === 'mi-barberia' && porAprobar > 0
                  ? t.porAprobar(porAprobar)
                  : null;
            return (
              <ItemMenu
                key={seccion.id}
                seccion={seccion}
                activa={seccionActivaId === seccion.id}
                compacto={compacto}
                alNavegar={alNavegar}
                contador={contador}
                etiquetaContador={etiquetaContador}
              />
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto shrink-0 border-t border-borde pt-2">
        <MenuCuenta
          compacto={compacto}
          activo={cuentaActiva}
          enHojaMovil={enHojaMovil}
          alNavegar={alNavegar}
        />
      </div>
    </>
  );
}

export interface ContextoMarcoPanel {
  notificacionesNoLeidas: number;
  mostrarCampanaEnEncabezado: boolean;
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
  const idNav = useId();
  const { pathname, search } = useLocation();
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const [plegado, setPlegado] = useState<boolean>(leerMenuPlegadoAlmacen);
  const [animarAncho, setAnimarAncho] = useState(false);

  const { barberiaId } = useBarberiaActiva();
  const { noLeidas } = useContadorNotificaciones(barberiaId);
  const suscripcion = useSuscripcion(barberiaId);
  const configuracion = useConfiguracion();
  const pendientes = configuracion.data
    ? Math.max(0, configuracion.data.progreso.total - configuracion.data.progreso.completos)
    : 0;
  const porAprobar = usePendientes(barberiaId).data?.total ?? 0;
  // Ajuste 4: quien ya es dueno de otra barberia ve un aviso no bloqueante si tiene una transferencia pendiente.
  const transferencias = useMisTransferencias(true);
  const pendientesTransferencia = transferencias.data ?? [];
  const primeraTransferencia = pendientesTransferencia[0];

  const resolucion = resolverRutaPanel(pathname, search);
  const compacto = modo === 'iconos' || (modo === 'completo' && plegado);
  const mostrarCampanaEnEncabezado = modo !== 'movil';

  // Limpia claves obsoletas del menú de dos grupos una sola vez al montar el marco.
  useEffect(() => {
    limpiarClavesMenuAnteriores();
  }, []);

  // Mantiene data-menu-plegado sincronizado en escritorio (>= 1024 px) y limpia al salir del panel.
  useLayoutEffect(() => {
    establecerMenuPlegado(modo === 'completo' && plegado, false);
  }, [modo, plegado]);

  useEffect(() => {
    return () => {
      establecerMenuPlegado(false, false);
    };
  }, []);

  // Título del navegador para páginas principales (y limpieza al salir del panel).
  useEffect(() => {
    if (resolucion.tituloDocumento !== null) {
      document.title = t.tituloDocumento(resolucion.tituloDocumento);
    } else if (!resolucion.clasificada) {
      document.title = t.tituloDocumentoDefecto;
    }
  }, [resolucion.tituloDocumento, resolucion.clasificada]);

  useEffect(() => {
    return () => {
      document.title = t.tituloDocumentoDefecto;
    };
  }, []);

  function alternarPlegado() {
    const siguiente = !plegado;
    setAnimarAncho(true);
    setPlegado(siguiente);
    establecerMenuPlegado(siguiente, true);
  }

  const contextoOutlet: ContextoMarcoPanel = {
    notificacionesNoLeidas: noLeidas,
    mostrarCampanaEnEncabezado,
  };

  const contadoresSeccion =
    resolucion.seccion?.id === 'mi-barberia' && porAprobar > 0
      ? { horarios: { cantidad: porAprobar, etiqueta: t.porAprobar(porAprobar) } }
      : undefined;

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
              <Menu
                idNav={idNav}
                compacto={false}
                enHojaMovil
                seccionActivaId={resolucion.seccion?.id ?? null}
                cuentaActiva={resolucion.zona === 'cuenta'}
                pendientes={pendientes}
                porAprobar={porAprobar}
                alNavegar={() => setHojaAbierta(false)}
              />
            </SheetContent>
          </Sheet>
          <WordmarkBarlis className="h-7" etiqueta={textos.marca.nombre} />
          <div className="ml-auto">
            <BotonCampana noLeidas={noLeidas} />
          </div>
        </header>
      ) : (
        <aside
          className={cn(
            'sticky top-0 flex h-dvh shrink-0 flex-col gap-2 overflow-hidden border-r border-borde bg-superficie py-3',
            animarAncho &&
              'sin-transicion-reducida transition-[width,padding] duration-(--duracion-base) ease-(--curva-salida)',
            compacto ? 'w-16 px-2' : 'w-60 px-4',
          )}
        >
          <div
            className={cn(
              'flex shrink-0 items-center gap-2',
              compacto ? 'flex-col justify-center' : 'justify-between',
            )}
          >
            <Marca compacta={compacto} />
            {modo === 'completo' ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-expanded={!plegado}
                aria-controls={idNav}
                aria-label={plegado ? t.abrirMenu : t.cerrarMenu}
                title={plegado ? t.abrirMenu : t.cerrarMenu}
                onClick={alternarPlegado}
                className="shrink-0"
              >
                {plegado ? (
                  <PanelLeftOpen aria-hidden="true" strokeWidth={1.75} className="size-4" />
                ) : (
                  <PanelLeftClose aria-hidden="true" strokeWidth={1.75} className="size-4" />
                )}
              </Button>
            ) : null}
          </div>
          <Menu
            idNav={idNav}
            compacto={compacto}
            seccionActivaId={resolucion.seccion?.id ?? null}
            cuentaActiva={resolucion.zona === 'cuenta'}
            pendientes={pendientes}
            porAprobar={porAprobar}
          />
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
        {resolucion.mostrarPestanas && resolucion.seccion && resolucion.pestana ? (
          <EncabezadoSeccion
            key={resolucion.seccion.id}
            seccion={resolucion.seccion}
            pestanaActiva={resolucion.pestana}
            mostrarCampana={mostrarCampanaEnEncabezado}
            notificacionesNoLeidas={noLeidas}
            contadores={contadoresSeccion}
          >
            <Outlet context={contextoOutlet} />
          </EncabezadoSeccion>
        ) : (
          <Outlet context={contextoOutlet} />
        )}
      </main>
    </div>
  );
}
