// Ayuda en un ícono ⓘ (PNL-01, Principio de UI 2): botón enfocable con aria-label obligatorio que
// abre un Popover con Enter, Espacio, clic o toque. No depende del hover; en escritorio además se
// muestra al pasar el ratón o al enfocar con el teclado. Escape cierra.
import { Info } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { cn } from '@/utilidades/cn';

type Props = {
  /** Nombre accesible del botón (texto de la pantalla). Obligatorio: el ícono va solo. */
  'aria-label': string;
  children: ReactNode;
  className?: string;
};

export function AyudaInfo({ 'aria-label': etiqueta, children, className }: Props) {
  const [abierto, setAbierto] = useState(false);
  // Abierto por clic, toque o teclado: el hover y el foco ya no lo cierran.
  const fijado = useRef(false);

  function alCambiar(valor: boolean) {
    fijado.current = valor;
    setAbierto(valor);
  }

  return (
    <Popover open={abierto} onOpenChange={alCambiar}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={etiqueta}
          onPointerEnter={(e) => {
            if (e.pointerType === 'mouse') setAbierto(true);
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse' && !fijado.current) setAbierto(false);
          }}
          onKeyDown={(e) => {
            // Enter y Espacio abren o cierran; se evita el clic nativo para no alternar dos veces.
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              alCambiar(!abierto || !fijado.current);
            }
          }}
          onKeyUp={(e) => {
            if (e.key === ' ') e.preventDefault();
          }}
          onBlur={() => {
            if (!fijado.current) setAbierto(false);
          }}
          className={cn(
            'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-boton text-texto-secundario transition-colors outline-none hover:text-tinta focus-visible:ring-[3px] focus-visible:ring-ring/50',
            className,
          )}
        >
          <Info aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent>{children}</PopoverContent>
    </Popover>
  );
}
