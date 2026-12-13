// shadcn/ui adaptado a la paleta (D-26): hoja lateral izquierda para el menú móvil. Es un diálogo
// de radix (trampa de foco y Escape). Sin sombras: la separa un borde de 1 px.
import { X } from 'lucide-react';
import { Dialog as SheetPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

function Sheet(props: React.ComponentProps<typeof SheetPrimitive.Root>) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger(props: React.ComponentProps<typeof SheetPrimitive.Trigger>) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose(props: React.ComponentProps<typeof SheetPrimitive.Close>) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetContent({
  className,
  children,
  etiquetaCerrar = 'Cerrar',
  lado = 'izquierda',
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Content> & {
  etiquetaCerrar?: string;
  // Derecha: panel de detalle sobre una pantalla (más ancho, borde a la izquierda).
  lado?: 'izquierda' | 'derecha';
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay data-slot="sheet-overlay" className="fixed inset-0 z-50 bg-velo/50" />
      <SheetPrimitive.Content
        data-slot="sheet-content"
        className={cn(
          'fixed inset-y-0 z-50 flex h-full flex-col gap-4 bg-superficie p-4 text-tinta shadow-(--sombra-hoja) outline-none',
          lado === 'izquierda'
            ? 'left-0 w-4/5 max-w-sm border-r border-borde'
            : 'right-0 w-full max-w-md overflow-y-auto border-l border-borde',
          className,
        )}
        {...props}
      >
        {children}
        <SheetPrimitive.Close
          aria-label={etiquetaCerrar}
          className="absolute top-2 right-2 inline-flex size-11 cursor-pointer items-center justify-center rounded-boton text-texto-secundario transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none hover:bg-borde/60 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </SheetPrimitive.Close>
      </SheetPrimitive.Content>
    </SheetPrimitive.Portal>
  );
}

function SheetHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex flex-col gap-1 pr-10', className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn('subtitulo text-tinta', className)}
      {...props}
    />
  );
}

function SheetDescription({
  className,
  ...props
}: React.ComponentProps<typeof SheetPrimitive.Description>) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn('texto-chico text-texto-secundario', className)}
      {...props}
    />
  );
}

export { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger };
