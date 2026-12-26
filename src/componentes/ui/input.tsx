// shadcn/ui adaptado a la paleta (D-26): radio chico, superficie y borde de 1 px, sin sombras.
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'cuerpo h-11 w-full min-w-0 rounded-chico border border-borde-secundario bg-superficie px-3 py-2 text-tinta transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none selection:bg-primario selection:text-sobre-primario placeholder:text-texto-secundario disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:border-tinta focus-visible:ring-3 focus-visible:ring-tinta/20',
        'aria-invalid:border-error aria-invalid:ring-error/20',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
