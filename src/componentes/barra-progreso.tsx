// Barra de progreso accesible (PNL-03): role="progressbar" con el valor actual y el máximo.
import { cn } from '@/utilidades/cn';

type Props = { valor: number; total: number; etiqueta: string; className?: string };

export function BarraProgreso({ valor, total, etiqueta, className }: Props) {
  const porcentaje = total > 0 ? Math.min(100, Math.round((valor / total) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={valor}
      className={cn('h-2 w-full overflow-hidden rounded-total bg-borde', className)}
    >
      <div className="h-full rounded-total bg-primario" style={{ width: `${porcentaje}%` }} />
    </div>
  );
}
