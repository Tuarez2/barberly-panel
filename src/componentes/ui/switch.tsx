// shadcn/ui adaptado a la paleta (D-26): interruptor sí/no (PNL-01, Principio de UI 1). El área de
// clic llega a 44 px con un pseudo-elemento; el foco usa --color-ring.
import { Switch as SwitchPrimitive } from 'radix-ui';
import type * as React from 'react';

import { cn } from '@/utilidades/cn';

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-total border border-borde bg-borde transition-colors outline-none before:absolute before:-inset-2.5 before:content-[''] focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primario data-[state=checked]:bg-primario",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-4 translate-x-1 rounded-total bg-superficie transition-transform data-[state=checked]:translate-x-6 data-[state=checked]:bg-sobre-primario"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
