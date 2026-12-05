// Estado de error único (PNL-01, Principio de UI 5): CloudOff, mensaje y Reintentar con RotateCw.
import { CloudOff, RotateCw } from 'lucide-react';

import { Button } from '@/componentes/ui/button';
import { cn } from '@/utilidades/cn';

type Props = {
  mensaje: string;
  textoReintentar: string;
  alReintentar: () => void;
  className?: string;
};

export function EstadoError({ mensaje, textoReintentar, alReintentar, className }: Props) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center gap-3 px-4 py-10 text-center', className)}
    >
      <CloudOff aria-hidden="true" strokeWidth={1.75} className="size-8 text-error" />
      <p className="cuerpo text-tinta">{mensaje}</p>
      <Button variant="outline" onClick={alReintentar}>
        <RotateCw aria-hidden="true" strokeWidth={1.75} />
        {textoReintentar}
      </Button>
    </div>
  );
}
