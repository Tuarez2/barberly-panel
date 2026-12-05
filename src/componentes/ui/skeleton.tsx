// shadcn/ui adaptado a la paleta (D-26): esqueleto con la forma del contenido (Principio de UI 5).
// La pulsación se apaga con "reducir movimiento" (motion-reduce).
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-chico bg-borde motion-reduce:animate-none', className)}
      {...props}
    />
  );
}

export { Skeleton };
