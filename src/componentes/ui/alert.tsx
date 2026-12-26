// shadcn/ui adaptado a la paleta (D-26): borde de 1 px y radio chico, sin sombras. El error usa
// colorError sobre la superficie (identidad-visual.md §2).
import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

const alertVariants = cva(
  'texto-chico relative grid w-full grid-cols-[0_1fr] items-start gap-y-0.5 rounded-chico border px-4 py-3 has-[>svg]:grid-cols-[1rem_1fr] has-[>svg]:gap-x-3 [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current',
  {
    variants: {
      variant: {
        default: 'border-borde bg-superficie text-tinta',
        destructive: 'border-error/40 bg-superficie text-error',
        success: 'border-exito/40 bg-superficie text-exito',
        warning: 'border-aviso/40 bg-superficie text-aviso',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<'div'> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-title"
      className={cn('col-start-2 font-semibold', className)}
      {...props}
    />
  );
}

function AlertDescription({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-description"
      className={cn('col-start-2 grid justify-items-start gap-1', className)}
      {...props}
    />
  );
}

export { Alert, AlertDescription, AlertTitle };
