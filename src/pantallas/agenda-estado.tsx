// Aspecto de cada estado de cita (panel-2.md, Principio de UI 7): ícono, texto y color; el estado
// nunca depende solo del color. Incluye la leyenda de la Agenda.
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

const VISUAL_ESTADO: Record<EstadoCita, { Icono: LucideIcon; clases: string }> = {
  PENDIENTE: { Icono: Hourglass, clases: 'border-aviso/50 bg-aviso/10 text-aviso' },
  CONFIRMADA: { Icono: CalendarCheck, clases: 'border-exito/50 bg-exito/10 text-exito' },
  COMPLETADA: { Icono: CheckCheck, clases: 'border-tinta/40 bg-superficie text-tinta' },
  CANCELADA: { Icono: XCircle, clases: 'border-error/50 bg-error/10 text-error' },
  AUSENTE: { Icono: UserX, clases: 'border-acento/60 bg-acento/15 text-acento-texto' },
};

// T8.63: borde izquierdo y tinte sutil por estado en las tarjetas de la vista Día,
// para no recortar el nombre del cliente con una etiqueta en línea.
export const ESTILO_TARJETA_ESTADO: Record<EstadoCita, string> = {
  PENDIENTE: 'border-l-4 border-l-aviso bg-aviso/10 hover:bg-aviso/15',
  CONFIRMADA: 'border-l-4 border-l-exito bg-exito/10 hover:bg-exito/15',
  COMPLETADA: 'border-l-4 border-l-tinta bg-superficie hover:bg-fondo',
  CANCELADA: 'border-l-4 border-l-error bg-error/10 opacity-75 hover:bg-error/15',
  AUSENTE: 'border-l-4 border-l-acento bg-acento/15 hover:bg-acento/20',
};

export function InsigniaEstado({
  estado,
  className,
  soloIcono = false,
}: {
  estado: EstadoCita;
  className?: string;
  soloIcono?: boolean;
}) {
  const { Icono, clases } = VISUAL_ESTADO[estado];
  return (
    <span
      className={cn(
        'texto-chico inline-flex w-fit shrink-0 items-center gap-1 rounded-total border px-2 py-0.5 font-semibold whitespace-nowrap',
        clases,
        className,
      )}
    >
      <Icono aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
      <span className={soloIcono ? 'sr-only' : undefined}>{t.estados[estado]}</span>
    </span>
  );
}

export function IndicadorPorCerrar() {
  return (
    <span className="texto-chico inline-flex items-center gap-1 font-semibold text-aviso">
      <Clock aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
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
