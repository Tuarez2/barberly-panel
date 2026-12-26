// Selector de hora (PNL-01, RN-10, Principio de UI 1): se puede escribir HH:mm o elegir de una lista
// en bloques de `paso` minutos entre `desde` y `hasta`. Patrón combobox: ↓/↑ mueven, Enter elige,
// Escape cierra. Un texto fuera de la rejilla se descarta al salir y vuelve al valor anterior.
import { useId, useMemo, useState } from 'react';

import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

type Props = {
  value: string | undefined;
  onChange: (hora: string) => void;
  onBlur?: () => void;
  /** Primera hora de la lista, HH:mm. */
  desde?: string;
  /** Última hora de la lista, HH:mm. */
  hasta?: string;
  /** Minutos entre opciones. */
  paso?: number;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
};

function aMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function aHora(minutos: number): string {
  const h = String(Math.floor(minutos / 60)).padStart(2, '0');
  const m = String(minutos % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function horasDisponibles(desde: string, hasta: string, paso: number): string[] {
  const horas: string[] = [];
  for (let m = aMinutos(desde); m <= aMinutos(hasta); m += paso) horas.push(aHora(m));
  return horas;
}

export function SelectorHora({
  value,
  onChange,
  onBlur,
  desde = '00:00',
  hasta = '23:45',
  paso = 15,
  disabled,
  className,
  id,
  ...resto
}: Props) {
  const idAuto = useId();
  const idLista = `${id ?? idAuto}-lista`;
  const opciones = useMemo(() => horasDisponibles(desde, hasta, paso), [desde, hasta, paso]);
  const [abierta, setAbierta] = useState(false);
  const [borrador, setBorrador] = useState<string | null>(null);
  const [activa, setActiva] = useState(0);

  function elegir(hora: string) {
    onChange(hora);
    setBorrador(null);
    setAbierta(false);
  }

  function abrir() {
    const i = value ? opciones.indexOf(value) : -1;
    setActiva(i === -1 ? 0 : i);
    setAbierta(true);
  }

  function alSalir() {
    const texto = (borrador ?? '').trim();
    if (borrador !== null) {
      const normal = /^\d{1,2}:\d{2}$/.test(texto) ? aHora(aMinutos(texto)) : '';
      if (opciones.includes(normal)) onChange(normal);
      setBorrador(null);
    }
    setAbierta(false);
    onBlur?.();
  }

  function alTeclear(tecla: string): boolean {
    if (tecla === 'ArrowDown') {
      if (!abierta) abrir();
      else setActiva((i) => Math.min(opciones.length - 1, i + 1));
    } else if (tecla === 'ArrowUp') {
      if (!abierta) abrir();
      else setActiva((i) => Math.max(0, i - 1));
    } else if (tecla === 'Enter' && abierta && opciones[activa]) {
      elegir(opciones[activa]);
    } else if (tecla === 'Escape' && abierta) {
      setAbierta(false);
    } else {
      return false;
    }
    return true;
  }

  return (
    <div className={cn('relative inline-block w-28', className)}>
      <input
        {...resto}
        id={id ?? idAuto}
        type="text"
        inputMode="numeric"
        role="combobox"
        aria-expanded={abierta}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={abierta ? `${idLista}-${activa}` : undefined}
        placeholder={textos.selectorHora.placeholder}
        disabled={disabled}
        value={borrador ?? value ?? ''}
        onChange={(e) => setBorrador(e.target.value)}
        onFocus={abrir}
        onClick={abrir}
        onBlur={alSalir}
        onKeyDown={(e) => {
          if (alTeclear(e.key)) e.preventDefault();
        }}
        className="cuerpo h-11 w-full rounded-chico border border-borde bg-superficie px-3 text-tinta tabular-nums outline-none focus-visible:border-primario focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-error aria-invalid:ring-error/20"
      />
      {abierta ? (
        <ul
          id={idLista}
          role="listbox"
          className="absolute top-full left-0 z-50 mt-1 max-h-60 w-full min-w-28 overflow-y-auto rounded-chico border border-borde bg-popover p-1 text-popover-foreground"
        >
          {opciones.map((hora, i) => (
            <li
              key={hora}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={hora === value}
              // mouseDown evita que el campo pierda el foco antes de elegir.
              onMouseDown={(e) => {
                e.preventDefault();
                elegir(hora);
              }}
              ref={(el) => {
                if (el && i === activa) el.scrollIntoView?.({ block: 'nearest' });
              }}
              className={cn(
                'cuerpo flex min-h-11 cursor-pointer items-center rounded-chico px-3 tabular-nums',
                i === activa && 'bg-borde/60',
                hora === value && 'font-semibold',
              )}
            >
              {hora}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
