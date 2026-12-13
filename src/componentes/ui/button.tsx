// shadcn/ui adaptado a la paleta (D-26, identidad-visual.md §2 a §4): radio de boton, sin sombras.
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

const buttonVariants = cva(
  "cuerpo-fuerte inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-boton whitespace-nowrap transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Sin cambios (disabled sin aria-busy): gris neutro con contraste AA (4.95:1 claro, 5.87:1 oscuro).
        // Cargando (disabled + aria-busy="true"): mantiene el primario atenuado.
        default:
          'bg-primario text-sobre-primario hover:bg-primario-presionado disabled:not-[aria-busy=true]:bg-borde disabled:not-[aria-busy=true]:text-texto-secundario disabled:not-[aria-busy=true]:opacity-100',
        destructive: 'bg-error text-sobre-primario hover:bg-error/90',
        outline: 'border border-borde bg-superficie text-tinta hover:bg-fondo',
        secondary: 'bg-superficie text-tinta hover:bg-borde/60',
        ghost: 'text-tinta hover:bg-borde/60',
        link: 'text-texto-primario underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-12 px-5 has-[>svg]:px-4',
        sm: 'h-9 gap-1.5 px-3 has-[>svg]:px-2.5',
        lg: 'h-12 px-6 has-[>svg]:px-5',
        icon: 'size-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants };
