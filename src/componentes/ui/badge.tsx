// shadcn/ui adaptado a la paleta (D-26, identidad-visual.md §2 y §4): insignia con radioTotal. El
// texto va en tintas con contraste AA sobre la superficie; el estado no depende solo del color, así
// que quien la use debe incluir texto (y, si procede, un ícono).
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

const badgeVariants = cva(
  'texto-chico inline-flex w-fit shrink-0 items-center justify-center gap-1 rounded-total border px-2.5 py-0.5 font-semibold whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3.5',
  {
    variants: {
      variant: {
        neutra: 'border-borde bg-superficie text-tinta',
        exito: 'border-exito/40 bg-exito/10 text-exito',
        aviso: 'border-aviso/40 bg-aviso/10 text-aviso',
        error: 'border-error/40 bg-error/10 text-error',
        acento: 'border-acento/50 bg-acento/15 text-acento-texto',
      },
    },
    defaultVariants: { variant: 'neutra' },
  },
);

function Badge({
  className,
  variant = 'neutra',
  asChild = false,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'span';

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Badge, badgeVariants };
