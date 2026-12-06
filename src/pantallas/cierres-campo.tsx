// Campo del formulario de cierres: etiqueta, control y mensaje de error junto al campo.
import type { ReactNode } from 'react';

import { tipografia } from '@/tema';
import { cn } from '@/utilidades/cn';

export function Campo({
  id,
  etiqueta,
  error,
  children,
}: {
  id: string;
  etiqueta: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className={cn(tipografia.textoChico, 'text-error')}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
