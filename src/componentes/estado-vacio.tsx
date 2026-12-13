// Estado vacío (PNL-01, Principio de UI 5): ícono, una línea y una acción primaria opcional.
import type { LucideIcon } from 'lucide-react';

import { Button } from '@/componentes/ui/button';
import { cn } from '@/utilidades/cn';

type Props = {
  icono: LucideIcon;
  texto: string;
  textoAccion?: string;
  alAccion?: () => void;
  varianteAccion?: 'default' | 'outline' | 'secondary';
  className?: string;
};

export function EstadoVacio({
  icono: Icono,
  texto,
  textoAccion,
  alAccion,
  varianteAccion = 'default',
  className,
}: Props) {
  return (
    <div
      role="status"
      className={cn('flex flex-col items-center gap-3 px-4 py-10 text-center', className)}
    >
      <Icono aria-hidden="true" strokeWidth={1.75} className="size-8 text-texto-secundario" />
      <p className="cuerpo text-tinta">{texto}</p>
      {textoAccion && alAccion ? (
        <Button variant={varianteAccion} onClick={alAccion}>
          {textoAccion}
        </Button>
      ) : null}
    </div>
  );
}
