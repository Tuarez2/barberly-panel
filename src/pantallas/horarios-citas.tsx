// Lista de citas que ya no caben en el horario nuevo (RN-24, nodo 18:1424). Fecha y hora en la
// zona de la barbería (nunca la del navegador); el cliente se completa con GET /citas/:id.
import { useQueries } from '@tanstack/react-query';
import { Link } from 'react-router';

import { claveDetalleCita, obtenerCita } from '@/api/citas';
import type { CitaAfectada } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { ErrorHorarios } from './horarios-estados';

const t = textos.horarios;

function formatear(iso: string, zonaHoraria: string, opciones: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-EC', { ...opciones, timeZone: zonaHoraria }).format(
    new Date(iso),
  );
}

const HORA: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };

export function ListaCitasAfectadas({ citas }: { citas: CitaAfectada[] }) {
  const barberia = useBarberiaGestion();
  const zonaHoraria = barberia.data?.zonaHoraria;
  const detalles = useQueries({
    queries: citas.map((cita) => ({
      queryKey: claveDetalleCita(cita.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => obtenerCita(cita.id, signal),
    })),
  });

  if (!zonaHoraria) {
    return barberia.isError ? (
      <ErrorHorarios error={barberia.error} alReintentar={() => void barberia.refetch()} />
    ) : (
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')} role="status">
        {t.afectadasCargando}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-borde border-y border-borde">
      {citas.map((cita, indice) => {
        const detalle = detalles[indice]?.data;
        const cliente =
          (detalle && 'cliente' in detalle ? detalle.cliente.nombre : null) ?? t.clienteDesconocido;
        const fecha = formatear(cita.iniciaEn, zonaHoraria, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        });
        const rango = t.rango(
          formatear(cita.iniciaEn, zonaHoraria, HORA),
          formatear(cita.terminaEn, zonaHoraria, HORA),
        );
        return (
          <li key={cita.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="grid gap-0.5">
              <span className={cn(tipografia.cuerpo, 'text-tinta first-letter:uppercase')}>
                {fecha} · <span className="cifra">{rango}</span>
              </span>
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {cliente} · {t.citaAfectada(cita.servicio.nombre, cita.barbero.nombreVisible)}
              </span>
            </div>
            <Link
              to={`/agenda/citas/${cita.id}`}
              aria-label={t.verCitaDe(cliente)}
              className={cn(tipografia.cuerpoFuerte, 'text-primario underline underline-offset-2')}
            >
              {t.verCita}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
