import { type ReactNode, useEffect, useRef } from 'react';
import { useLocation } from 'react-router';

import { cn } from '@/utilidades/cn';

export function SeccionDestino({
  id,
  etiqueta,
  className,
  children,
}: {
  id: string;
  etiqueta: string;
  className?: string;
  children: ReactNode;
}) {
  const ubicacion = useLocation();
  const destino = useRef<HTMLElement>(null);

  useEffect(() => {
    if (ubicacion.hash !== `#${id}`) return;
    destino.current?.focus({ preventScroll: true });
    destino.current?.scrollIntoView?.({ block: 'start' });
  }, [id, ubicacion.hash, ubicacion.key]);

  return (
    <section
      id={id}
      ref={destino}
      tabIndex={-1}
      aria-label={etiqueta}
      className={cn('min-w-0 scroll-mt-20 rounded-tarjeta focus-visible:outline-ring', className)}
    >
      {children}
    </section>
  );
}
