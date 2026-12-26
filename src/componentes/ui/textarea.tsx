// shadcn/ui adaptado a la paleta (D-26): mismo aspecto que Input.
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'cuerpo flex min-h-24 w-full min-w-0 rounded-chico border border-borde-secundario bg-superficie px-3 py-2 text-tinta transition-colors outline-none selection:bg-primario selection:text-sobre-primario placeholder:text-texto-secundario disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        'focus-visible:border-tinta focus-visible:ring-3 focus-visible:ring-tinta/20',
        'aria-invalid:border-error aria-invalid:ring-error/20',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
