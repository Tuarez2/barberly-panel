// Bloque unificado "Te necesita" del Resumen (D-156, T10.362, T10.363):
// - Reemplaza la tarjeta de bloqueos por aprobar y el viejo bloque "Avisos".
// - Bloqueos por aprobar arriba (hasta 3 + enlace "Ver los N"), usando FilaPendiente con Aprobar
//   en outline (nunca rojo) y sin botón global de "Aprobar todos".
// - Avisos ordenados por urgencia: devoluciones, fuera de horario, sin cerrar, barbero sin horario,
//   invitaciones y clientes por recuperar.
// - Si no hay nada que atender, no se muestra.
import {
  CalendarClock,
  CalendarX,
  Clock,
  EyeOff,
  type LucideIcon,
  RotateCcw,
  UserPlus,
  UserRoundX,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';

import type { AvisoResumen, Bloqueo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { FilaOpcion } from '@/componentes/fila-opcion';
import { Button } from '@/componentes/ui/button';
import { Card } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import {
  enfocarSiguienteBloqueoOTitulo,
  FilaPendiente,
  useListaPendientesAnimada,
} from './cierres-pendientes';

const r = textos.resumen;
const MAXIMO_BLOQUEOS_RESUMEN = 3;

const ORDEN_URGENCIA: Record<AvisoResumen['tipo'], number> = {
  DEVOLUCIONES_PENDIENTES: 1,
  CITAS_FUERA_DE_HORARIO: 2,
  CITAS_SIN_CERRAR: 3,
  BARBERO_SIN_HORARIO: 4,
  INVITACION_PENDIENTE: 5,
  CLIENTES_INACTIVOS: 6,
  BARBERIA_PAUSADA: 99,
};

const ICONO_AVISO: Record<AvisoResumen['tipo'], LucideIcon> = {
  DEVOLUCIONES_PENDIENTES: RotateCcw,
  CITAS_FUERA_DE_HORARIO: CalendarX,
  CITAS_SIN_CERRAR: Clock,
  BARBERO_SIN_HORARIO: CalendarClock,
  INVITACION_PENDIENTE: UserPlus,
  CLIENTES_INACTIVOS: UserRoundX,
  BARBERIA_PAUSADA: EyeOff,
};

function textoAviso(aviso: AvisoResumen): string {
  switch (aviso.tipo) {
    case 'DEVOLUCIONES_PENDIENTES':
      return r.aviso.DEVOLUCIONES_PENDIENTES(aviso.cantidad);
    case 'INVITACION_PENDIENTE':
      return r.aviso.INVITACION_PENDIENTE(aviso.nombre);
    case 'BARBERO_SIN_HORARIO':
      return r.aviso.BARBERO_SIN_HORARIO(aviso.nombre);
    case 'CITAS_SIN_CERRAR':
      return r.aviso.CITAS_SIN_CERRAR(aviso.cantidad, aviso.nombre);
    case 'CITAS_FUERA_DE_HORARIO':
      return r.aviso.CITAS_FUERA_DE_HORARIO(aviso.cantidad);
    case 'CLIENTES_INACTIVOS':
      return r.aviso.CLIENTES_INACTIVOS(aviso.cantidad);
    case 'BARBERIA_PAUSADA':
      return r.aviso.BARBERIA_PAUSADA();
  }
}

function destinoAviso(aviso: AvisoResumen): string {
  switch (aviso.tipo) {
    case 'DEVOLUCIONES_PENDIENTES':
      return '/devoluciones';
    case 'CITAS_FUERA_DE_HORARIO':
      return '/horarios';
    case 'CITAS_SIN_CERRAR':
      return aviso.barberoId
        ? `/agenda?vista=lista&barbero=${encodeURIComponent(aviso.barberoId)}`
        : '/agenda?vista=lista';
    case 'BARBERO_SIN_HORARIO':
      return aviso.barberoId
        ? `/horarios?barbero=${encodeURIComponent(aviso.barberoId)}`
        : '/horarios';
    case 'INVITACION_PENDIENTE':
      return aviso.membresiaId ? `/equipo/${aviso.membresiaId}` : '/equipo';
    case 'CLIENTES_INACTIVOS':
      return '/clientes-inactivos';
    case 'BARBERIA_PAUSADA':
      return '/barberia';
  }
}

interface Props {
  barberiaId: string;
  zona: string;
  pendientes: readonly Bloqueo[];
  totalPendientes: number;
  avisos: readonly AvisoResumen[];
  nombreDe: (barberoId: string | null) => string | null;
  className?: string;
}

export function BloqueTeNecesita({
  barberiaId,
  zona,
  pendientes,
  totalPendientes,
  avisos,
  nombreDe,
  className,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const refListaBloqueos = useRef<HTMLUListElement | null>(null);
  const refTitulo = useRef<HTMLHeadingElement | null>(null);

  const { filas, iniciarSalida, completarSalida } = useListaPendientesAnimada(pendientes);
  const bloqueosVisibles = filas.slice(0, MAXIMO_BLOQUEOS_RESUMEN);
  const avisosOrdenados = avisos
    .filter((a) => a.tipo !== 'BARBERIA_PAUSADA')
    .sort((a, b) => ORDEN_URGENCIA[a.tipo] - ORDEN_URGENCIA[b.tipo]);

  const hayBloqueos = bloqueosVisibles.length > 0;
  const hayAvisos = avisosOrdenados.length > 0;
  const mostrarVerTodos = totalPendientes > MAXIMO_BLOQUEOS_RESUMEN && hayBloqueos;

  if (!hayBloqueos && !hayAvisos && !error) return null;

  return (
    <section
      aria-labelledby="titulo-te-necesita"
      data-testid="bloque-te-necesita"
      className={cn('grid min-w-0 content-start gap-2', className)}
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2
          id="titulo-te-necesita"
          ref={refTitulo}
          tabIndex={-1}
          className={cn(tipografia.subtitulo, 'text-tinta outline-none')}
        >
          {r.teNecesita}
        </h2>
        {mostrarVerTodos ? (
          <Button asChild variant="ghost" size="sm" className="text-tinta">
            <Link to="/horarios/cierres">{r.verTodosBloqueos(totalPendientes)}</Link>
          </Button>
        ) : null}
      </div>

      {error ? <AvisoError mensaje={error} /> : null}

      {hayBloqueos || hayAvisos ? (
        <Card className="gap-0 overflow-hidden py-0">
          {hayBloqueos ? (
            <ul
              ref={refListaBloqueos}
              aria-label={textos.cierres.porAprobarLista}
              className={cn('divide-y divide-borde px-4', hayAvisos && 'border-b border-borde')}
            >
              {bloqueosVisibles.map((bloqueo, indice) => (
                <FilaPendiente
                  key={bloqueo.id}
                  bloqueo={bloqueo}
                  barberiaId={barberiaId}
                  zona={zona}
                  nombreBarbero={nombreDe(bloqueo.barberoId)}
                  alError={setError}
                  varianteAprobar="outline"
                  mostrarEditar={false}
                  alIniciarSalida={(b) => iniciarSalida(b, indice)}
                  alCompletarSalida={(id) => {
                    enfocarSiguienteBloqueoOTitulo(refListaBloqueos.current, refTitulo.current, id);
                    completarSalida(id);
                  }}
                />
              ))}
            </ul>
          ) : null}
          {hayAvisos ? (
            <ul>
              {avisosOrdenados.map((aviso, i) => (
                <li key={`${aviso.tipo}-${aviso.membresiaId ?? aviso.barberoId ?? i}`}>
                  <FilaOpcion
                    primera={i === 0}
                    icono={ICONO_AVISO[aviso.tipo]}
                    iconoClassName="text-aviso"
                    etiqueta={textoAviso(aviso)}
                    to={destinoAviso(aviso)}
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      ) : null}
    </section>
  );
}
