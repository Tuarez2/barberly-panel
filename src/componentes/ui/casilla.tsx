import { Check } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@/utilidades/cn';

export function Casilla({ className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <span className={cn('relative inline-grid size-5 shrink-0 place-items-center', className)}>
      <input
        {...props}
        type="checkbox"
        className="peer size-full cursor-pointer appearance-none rounded border border-borde bg-superficie checked:border-tinta checked:bg-tinta focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tinta disabled:cursor-not-allowed disabled:opacity-50"
      />
      <Check
        aria-hidden="true"
        strokeWidth={1.75}
        className="pointer-events-none absolute size-4 text-fondo opacity-0 peer-checked:opacity-100"
      />
    </span>
  );
}
