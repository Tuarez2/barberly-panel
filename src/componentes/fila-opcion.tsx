// Fila de opción reutilizable para listas de acciones y configuración (identidad-visual.md §4, E4B.N).
import { ChevronRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/utilidades/cn';

type Props = {
  icono?: LucideIcon;
  etiqueta: string;
  descripcion?: string;
  valor?: string;
  derecha?: ReactNode;
  primera?: boolean;
  alPresionar?: () => void;
  className?: string;
};

export function FilaOpcion({
  icono: Icono,
  etiqueta,
  descripcion,
  valor,
  derecha,
  primera = false,
  alPresionar,
  className,
}: Props) {
  const clasesBase = cn(
    'flex min-h-12 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-(--duracion-rapida) ease-(--curva-salida)',
    !primera && 'border-t border-borde',
    className,
  );

  const contenido = (
    <>
      {Icono ? (
        <Icono aria-hidden="true" strokeWidth={1.75} className="size-5 shrink-0 text-tinta" />
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="cuerpo text-tinta">{etiqueta}</span>
        {descripcion ? (
          <span className="texto-chico text-texto-secundario">{descripcion}</span>
        ) : null}
      </span>
      {valor ? <span className="texto-chico shrink-0 text-texto-secundario">{valor}</span> : null}
      {derecha}
      {alPresionar ? (
        <ChevronRight
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-4 shrink-0 text-texto-secundario"
        />
      ) : null}
    </>
  );

  if (!alPresionar) {
    return <div className={clasesBase}>{contenido}</div>;
  }

  return (
    <button
      type="button"
      onClick={alPresionar}
      className={cn(
        clasesBase,
        'cursor-pointer outline-none hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50',
      )}
    >
      {contenido}
    </button>
  );
}
