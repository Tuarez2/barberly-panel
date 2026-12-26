// Bloque de cuenta al pie del menú lateral y en la hoja de móvil (D-155, T10.357):
// - En escritorio/tablet abre un Popover con Perfil, Mi plan, Apariencia y Cerrar sesión.
// - En móvil (hoja lateral) muestra esas opciones directamente, sin desplegable anidado.
// - Si la foto no carga, muestra la inicial del nombre; se cierra al navegar y con Escape.
import { CircleUser, CreditCard } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';

import { urlArchivo } from '@/api/cliente';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { OPCIONES_TEMA, useTema } from '@/componentes/selector-tema';
import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/componentes/ui/tooltip';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.panel;
const ta = textos.apariencia;

function inicialDe(nombre: string | undefined): string {
  const limpio = (nombre ?? '').trim();
  return limpio ? limpio.charAt(0).toUpperCase() : '?';
}

function AvatarCuenta({ nombre, urlFoto }: { nombre: string; urlFoto: string | null }) {
  const [urlFallida, setUrlFallida] = useState<string | null>(null);
  const mostrarFoto = Boolean(urlFoto && urlFallida !== urlFoto);

  if (mostrarFoto && urlFoto) {
    return (
      <img
        src={urlArchivo(urlFoto)}
        alt=""
        aria-hidden="true"
        onError={() => setUrlFallida(urlFoto)}
        className="size-7 shrink-0 rounded-total border border-borde object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        tipografia.textoChico,
        'inline-flex size-7 shrink-0 items-center justify-center rounded-total border border-borde bg-fondo font-semibold text-tinta',
      )}
    >
      {inicialDe(nombre)}
    </span>
  );
}

function ControlApariencia() {
  const { tema, cambiar, anuncio } = useTema();
  return (
    <div className="grid gap-1.5 border-y border-borde py-2">
      <p className={cn(tipografia.etiqueta, 'px-2 text-texto-secundario')}>{ta.titulo}</p>
      <div role="group" aria-label={ta.titulo} className="grid grid-cols-3 gap-1">
        {OPCIONES_TEMA.map(({ modo, Icono }) => (
          <Button
            key={modo}
            type="button"
            variant={modo === tema ? 'outline' : 'ghost'}
            size="sm"
            aria-pressed={modo === tema}
            className={cn(
              'min-h-10 gap-1 px-2 text-xs',
              modo === tema && 'border-tinta font-semibold',
            )}
            onClick={() => cambiar(modo)}
          >
            <Icono aria-hidden="true" strokeWidth={1.75} className="size-3.5 shrink-0" />
            <span>{ta[modo]}</span>
          </Button>
        ))}
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {anuncio}
      </span>
    </div>
  );
}

function EnlacesCuenta({ pathname, alNavegar }: { pathname: string; alNavegar: () => void }) {
  const enPerfil = pathname === '/perfil' || pathname.startsWith('/perfil/');
  const enPlan = pathname === '/suscripcion';
  const claseBase = cn(
    tipografia.cuerpo,
    'flex min-h-11 items-center gap-2.5 rounded-boton px-3 text-texto-secundario outline-none transition-colors hover:bg-fondo hover:text-tinta focus-visible:ring-3 focus-visible:ring-ring/50',
  );

  return (
    <ul className="grid gap-0.5">
      <li>
        <Link
          to="/perfil"
          aria-current={enPerfil ? 'page' : undefined}
          onClick={alNavegar}
          className={cn(claseBase, enPerfil && 'bg-fondo font-semibold text-tinta')}
        >
          <CircleUser
            aria-hidden="true"
            strokeWidth={1.75}
            className={cn('size-4 shrink-0', enPerfil && 'text-primario')}
          />
          <span>{t.perfil}</span>
        </Link>
      </li>
      <li>
        <Link
          to="/suscripcion"
          aria-current={enPlan ? 'page' : undefined}
          onClick={alNavegar}
          className={cn(claseBase, enPlan && 'bg-fondo font-semibold text-tinta')}
        >
          <CreditCard
            aria-hidden="true"
            strokeWidth={1.75}
            className={cn('size-4 shrink-0', enPlan && 'text-primario')}
          />
          <span>{t.miPlan}</span>
        </Link>
      </li>
    </ul>
  );
}

interface Props {
  compacto: boolean;
  activo: boolean;
  enHojaMovil?: boolean;
  alNavegar?: () => void;
}

export function MenuCuenta({ compacto, activo, enHojaMovil = false, alNavegar }: Props) {
  const { perfil } = useSesion();
  const { pathname } = useLocation();
  const [rutaAbierta, setRutaAbierta] = useState<string | null>(null);

  const nombre = perfil?.nombre?.trim() || t.cuenta;
  const urlFoto = perfil?.urlFoto ?? null;
  const abierto = rutaAbierta === pathname;

  const cambiarAbierto = (siguiente: boolean) => {
    setRutaAbierta(siguiente ? pathname : null);
  };

  if (enHojaMovil) {
    return (
      <div className="grid gap-2">
        <div className="flex items-center gap-2.5 px-2 py-1">
          <AvatarCuenta nombre={nombre} urlFoto={urlFoto} />
          <span className={cn(tipografia.cuerpoFuerte, 'truncate text-tinta')}>{nombre}</span>
        </div>
        <EnlacesCuenta pathname={pathname} alNavegar={() => alNavegar?.()} />
        <ControlApariencia />
        <BotonCerrarSesion className="min-h-11 w-full justify-start" />
      </div>
    );
  }

  const disparador = (
    <button
      type="button"
      data-testid="boton-cuenta"
      data-activo={activo ? 'true' : undefined}
      aria-label={compacto ? `${t.cuenta}: ${nombre}` : undefined}
      className={cn(
        tipografia.cuerpo,
        'relative flex min-h-11 w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-boton px-2.5 text-left text-tinta outline-none transition-colors hover:bg-fondo focus-visible:ring-3 focus-visible:ring-ring/50',
        compacto && 'justify-center px-0',
        activo && 'bg-fondo font-semibold',
      )}
    >
      {activo ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-2 left-0 w-1 rounded-full bg-primario"
        />
      ) : null}
      <AvatarCuenta nombre={nombre} urlFoto={urlFoto} />
      {compacto ? null : (
        <span className="min-w-0 flex-1 truncate whitespace-nowrap">{nombre}</span>
      )}
    </button>
  );

  return (
    <Popover open={abierto} onOpenChange={cambiarAbierto}>
      {compacto ? (
        <Tooltip>
          <PopoverTrigger asChild>
            <TooltipTrigger asChild>{disparador}</TooltipTrigger>
          </PopoverTrigger>
          <TooltipContent side="right">{nombre}</TooltipContent>
        </Tooltip>
      ) : (
        <PopoverTrigger asChild>{disparador}</PopoverTrigger>
      )}
      <PopoverContent
        side={compacto ? 'right' : 'top'}
        align="start"
        className="grid w-64 gap-2 p-2"
      >
        <EnlacesCuenta pathname={pathname} alNavegar={() => setRutaAbierta(null)} />
        <ControlApariencia />
        <BotonCerrarSesion className="min-h-11 w-full justify-start" />
      </PopoverContent>
    </Popover>
  );
}
