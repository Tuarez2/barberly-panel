// Campo numérico guiado (PNL-01, Principio de UI 1): botones − y +, entrada editable y unidad
// visible. Compatible con React Hook Form (value, onChange, onBlur, aria-invalid). Flechas ↑/↓
// cambian por `paso`; el valor siempre queda entre `min` y `max`.
import { Minus, Plus } from 'lucide-react';
import { useId, useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { cn } from '@/utilidades/cn';

type Props = {
  value: number | undefined;
  onChange: (valor: number) => void;
  onBlur?: () => void;
  min: number;
  max: number;
  paso?: number;
  /** Unidad visible junto al número: min, días, %, $… */
  unidad?: string;
  /** Nombres accesibles de los botones (texto de la pantalla). */
  etiquetaMenos: string;
  etiquetaMas: string;
  /** Nombre accesible de la entrada si no hay un label asociado por `id`. */
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  id?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
};

function decimales(n: number): number {
  const texto = String(n);
  const i = texto.indexOf('.');
  return i === -1 ? 0 : texto.length - i - 1;
}

export function CampoNumero({
  value,
  onChange,
  onBlur,
  min,
  max,
  paso = 1,
  unidad,
  etiquetaMenos,
  etiquetaMas,
  disabled,
  className,
  id,
  ...resto
}: Props) {
  const idAuto = useId();
  const [borrador, setBorrador] = useState<string | null>(null);
  const precision = Math.max(decimales(paso), decimales(min));

  const limitar = (n: number) => Number(Math.min(max, Math.max(min, n)).toFixed(precision));
  const actual = value ?? min;

  function mover(direccion: 1 | -1) {
    setBorrador(null);
    onChange(limitar(actual + direccion * paso));
  }

  function alEscribir(texto: string) {
    setBorrador(texto);
    const n = Number(texto.replace(',', '.'));
    if (texto.trim() !== '' && Number.isFinite(n)) onChange(n);
  }

  function alSalir() {
    const n = borrador === null ? actual : Number((borrador || '').replace(',', '.'));
    if (borrador !== null) {
      onChange(limitar(Number.isFinite(n) && borrador.trim() !== '' ? n : actual));
      setBorrador(null);
    }
    onBlur?.();
  }

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={etiquetaMenos}
        disabled={disabled || actual <= min}
        onClick={() => mover(-1)}
      >
        <Minus aria-hidden="true" strokeWidth={1.75} />
      </Button>
      <input
        {...resto}
        id={id ?? idAuto}
        type="text"
        inputMode="decimal"
        role="spinbutton"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        disabled={disabled}
        value={borrador ?? (value === undefined ? '' : String(value))}
        onChange={(e) => alEscribir(e.target.value)}
        onBlur={alSalir}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            mover(e.key === 'ArrowUp' ? 1 : -1);
          }
        }}
        className="cuerpo h-11 w-20 min-w-0 rounded-chico border border-borde bg-superficie px-3 text-center text-tinta tabular-nums outline-none focus-visible:border-primario focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-error aria-invalid:ring-error/20"
      />
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={etiquetaMas}
        disabled={disabled || actual >= max}
        onClick={() => mover(1)}
      >
        <Plus aria-hidden="true" strokeWidth={1.75} />
      </Button>
      {unidad ? <span className="cuerpo text-texto-secundario">{unidad}</span> : null}
    </div>
  );
}
