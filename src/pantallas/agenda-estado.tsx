// Aspecto de cada estado de cita (D-120, D-157, T10.365): única fuente en todo el panel.
// Confirmada verde, Falta el anticipo ámbar, Cancelada roja, Completada y No vino neutras.
// Siempre con ícono y texto, nunca solo color.
import {
  CalendarCheck,
  CheckCheck,
  Clock,
  Hourglass,
  type LucideIcon,
  UserX,
  XCircle,
} from 'lucide-react';

import { ESTADOS_CITA, type EstadoCita } from '@/api/contrato';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.agenda;

export interface EstiloEstadoCita {
  Icono: LucideIcon;
  insignia: string;
  texto: string;
  bordeTarjeta: string;
  tinteTarjeta: string;
}

export const ESTILO_ESTADO: Record<EstadoCita, EstiloEstadoCita> = {
  PENDIENTE: {
    Icono: Hourglass,
    insignia: 'border-aviso/50 bg-aviso/10 text-aviso',
    texto: 'text-aviso',
    bordeTarjeta: 'border-l-4 border-l-aviso',
    tinteTarjeta: 'bg-aviso/10 group-hover/cita:bg-aviso/15',
  },
  CONFIRMADA: {
    Icono: CalendarCheck,
    insignia: 'border-exito/50 bg-exito/10 text-exito',
    texto: 'text-exito',
    bordeTarjeta: 'border-l-4 border-l-exito',
    tinteTarjeta: 'bg-exito/10 group-hover/cita:bg-exito/15',
  },
  COMPLETADA: {
    Icono: CheckCheck,
    insignia: 'border-borde-secundario bg-fondo text-texto-secundario',
    texto: 'text-texto-secundario',
    bordeTarjeta: 'border-l-4 border-l-borde-secundario',
    tinteTarjeta: 'bg-superficie group-hover/cita:bg-fondo',
  },
  CANCELADA: {
    Icono: XCircle,
    insignia: 'border-error/50 bg-error/10 text-error',
    texto: 'text-error',
    bordeTarjeta: 'border-l-4 border-l-error',
    tinteTarjeta: 'bg-error/10 group-hover/cita:bg-error/15',
  },
  AUSENTE: {
    Icono: UserX,
    insignia: 'border-borde-secundario bg-fondo text-texto-secundario',
    texto: 'text-texto-secundario',
    bordeTarjeta: 'border-l-4 border-l-borde-secundario',
    tinteTarjeta: 'bg-fondo group-hover/cita:bg-borde/40',
  },
};

export function InsigniaEstado({
  estado,
  className,
  soloIcono = false,
  compacta = false,
}: {
  estado: EstadoCita;
  className?: string;
  soloIcono?: boolean;
  compacta?: boolean;
}) {
  const { Icono, insignia } = ESTILO_ESTADO[estado];
  return (
    <span
      className={cn(
        'inline-flex min-w-0 max-w-full shrink items-center gap-1 rounded-total border text-left leading-tight font-semibold',
        compacta ? 'px-1.5 py-0.5 text-xs whitespace-normal' : 'texto-chico px-2 py-0.5',
        insignia,
        className,
      )}
    >
      <Icono
        aria-hidden="true"
        strokeWidth={1.75}
        className={cn('shrink-0', compacta ? 'size-3' : 'size-3.5')}
      />
      <span className={cn('min-w-0', soloIcono && 'sr-only')}>{t.estados[estado]}</span>
    </span>
  );
}

export function IndicadorPorCerrar() {
  return (
    <span className="texto-chico inline-flex items-center gap-1 font-semibold text-aviso">
      <Clock aria-hidden="true" strokeWidth={1.75} className="size-3.5 shrink-0" />
      {t.porCerrar}
    </span>
  );
}

export function Leyenda() {
  return (
    <ul aria-label={t.leyenda} className="flex flex-wrap items-center gap-2">
      {ESTADOS_CITA.map((estado) => (
        <li key={estado}>
          <InsigniaEstado estado={estado} />
        </li>
      ))}
      <li
        className={cn(
          tipografia.textoChico,
          'rounded-total border border-borde bg-borde/60 px-2 py-0.5 font-semibold text-texto-secundario',
        )}
      >
        {t.bloqueo}
      </li>
    </ul>
  );
}
