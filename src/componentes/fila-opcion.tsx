// Fila de opción reutilizable para listas de acciones, avisos y configuración (identidad-visual.md §4, E4B.N).
import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '@/utilidades/cn';

type Props = {
  icono?: LucideIcon;
  iconoClassName?: string;
  izquierda?: ReactNode;
  etiqueta: string;
  descripcion?: string;
  valor?: string;
  derecha?: ReactNode;
  primera?: boolean;
  to?: string;
  alPresionar?: () => void;
  ariaCurrent?: 'true' | 'page';
  className?: string;
};

export function FilaOpcion({
  icono: Icono,
  iconoClassName,
  izquierda,
  etiqueta,
  descripcion,
  valor,
  derecha,
  primera = false,
  to,
  alPresionar,
  ariaCurrent,
  className,
}: Props) {
  const interactiva = Boolean(to || alPresionar);
  const clasesBase = cn(
    'flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-(--duracion-rapida) ease-(--curva-salida)',
    !primera && 'border-t border-borde',
    className,
  );
  const clasesInteractiva =
    'cursor-pointer outline-none hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50';

  const contenido = (
    <>
      {izquierda}
      {Icono ? (
        <Icono
          aria-hidden="true"
          strokeWidth={1.75}
          className={cn('size-5 shrink-0 text-tinta', iconoClassName)}
        />
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="cuerpo block truncate text-tinta">{etiqueta}</span>
        {descripcion ? (
          <span className="texto-chico block truncate text-texto-secundario">{descripcion}</span>
        ) : null}
      </span>
      {valor ? <span className="texto-chico shrink-0 text-texto-secundario">{valor}</span> : null}
      {derecha}
      {interactiva ? (
        <ChevronRight
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-4 shrink-0 text-texto-secundario"
        />
      ) : null}
    </>
  );

  if (to) {
    return (
      <Link to={to} aria-current={ariaCurrent} className={cn(clasesBase, clasesInteractiva)}>
        {contenido}
      </Link>
    );
  }

  if (alPresionar) {
    return (
      <button
        type="button"
        aria-current={ariaCurrent}
        onClick={alPresionar}
        className={cn(clasesBase, clasesInteractiva)}
      >
        {contenido}
      </button>
    );
  }

  return <div className={clasesBase}>{contenido}</div>;
}
