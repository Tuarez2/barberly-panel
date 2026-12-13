// Chip de filtro seleccionable (identidad-visual.md §4 y §6.1, E4B.N).
import { cn } from '@/utilidades/cn';

type Props = {
  etiqueta: string;
  seleccionado: boolean;
  alPresionar: () => void;
  className?: string;
};

export function Chip({ etiqueta, seleccionado, alPresionar, className }: Props) {
  return (
    <button
      type="button"
      aria-pressed={seleccionado}
      onClick={alPresionar}
      className={cn(
        'texto-chico inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center rounded-chico bg-superficie px-4 transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
        seleccionado
          ? 'border-[1.5px] border-tinta font-semibold text-tinta'
          : 'border border-borde text-texto-secundario hover:text-tinta',
        className,
      )}
    >
      {etiqueta}
    </button>
  );
}
