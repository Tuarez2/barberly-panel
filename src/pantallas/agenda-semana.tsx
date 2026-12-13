// Vista Semana de la Agenda (AGE-03): 7 días (lunes a domingo) con las citas resumidas.
import { CalendarX } from 'lucide-react';
import { DateTime } from 'luxon';

import type { Agenda, CitaAgenda, EstadoCita } from '@/api/contrato';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { rangoSemana } from '@/utilidades/zona-horaria';

import { InsigniaEstado } from './agenda-estado';
import { etiquetaDiaCorta, horaLocal } from './agenda-utilidades';

const t = textos.agenda;

interface Props {
  fecha: string;
  zona: string;
  hoy: string;
  agenda: Agenda;
  barberoId: string | null;
  estado: EstadoCita | null;
  alAbrirDia: (fecha: string) => void;
  alAbrirCita: (citaId: string) => void;
}

function diasDeLaSemana(fecha: string, zona: string): string[] {
  const { desde } = rangoSemana(fecha, zona);
  const inicio = DateTime.fromISO(desde, { zone: 'UTC' });
  return Array.from({ length: 7 }, (_, i) => inicio.plus({ days: i }).toFormat('yyyy-MM-dd'));
}

export function AgendaSemana({
  fecha,
  zona,
  hoy,
  agenda,
  barberoId,
  estado,
  alAbrirDia,
  alAbrirCita,
}: Props) {
  const pasa = (c: CitaAgenda) =>
    (barberoId === null || c.barbero.id === barberoId) && (estado === null || c.estado === estado);
  const porDia = new Map(agenda.dias.map((d) => [d.fecha, d.citas.filter(pasa)]));
  const dias = diasDeLaSemana(fecha, zona);
  const total = [...porDia.values()].reduce((suma, lista) => suma + lista.length, 0);

  if (total === 0) return <EstadoVacio icono={CalendarX} texto={t.sinCitasSemana} />;

  return (
    <ol data-testid="agenda-semana" className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
      {dias.map((dia) => {
        const citas = porDia.get(dia) ?? [];
        return (
          <li
            key={dia}
            data-testid={`dia-${dia}`}
            className={cn(
              'grid content-start gap-2 rounded-tarjeta border bg-superficie p-3',
              dia === hoy ? 'border-2 border-acento' : 'border-borde',
            )}
          >
            <button
              type="button"
              aria-label={t.verDia(etiquetaDiaCorta(dia))}
              onClick={() => alAbrirDia(dia)}
              className={cn(
                tipografia.cuerpoFuerte,
                'min-h-11 cursor-pointer rounded-chico text-left text-tinta capitalize outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring',
              )}
            >
              {etiquetaDiaCorta(dia)}
            </button>
            {citas.length === 0 ? (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.sinCitasDiaSemana}
              </p>
            ) : (
              <ul className="grid gap-2">
                {citas.map((cita) => {
                  const cliente = cita.cliente.nombre ?? t.sinNombre;
                  const inicio = horaLocal(cita.iniciaEn, zona);
                  return (
                    <li key={cita.id}>
                      <button
                        type="button"
                        aria-label={t.citaEtiqueta(
                          cliente,
                          cita.servicio.nombre,
                          cita.barbero.nombreVisible,
                          inicio,
                          horaLocal(cita.terminaEn, zona),
                          t.estados[cita.estado],
                        )}
                        onClick={() => alAbrirCita(cita.id)}
                        data-cita-id={cita.id}
                        className="grid min-h-11 w-full cursor-pointer gap-1 rounded-chico border border-borde bg-fondo px-2 py-1 text-left transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none hover:bg-borde/40 focus-visible:ring-[3px] focus-visible:ring-ring"
                      >
                        <span
                          className={cn(tipografia.textoChico, 'truncate font-semibold text-tinta')}
                        >
                          {inicio} · {cliente}
                        </span>
                        <span
                          className={cn(tipografia.textoChico, 'truncate text-texto-secundario')}
                        >
                          {cita.servicio.nombre} · {cita.barbero.nombreVisible}
                        </span>
                        <InsigniaEstado estado={cita.estado} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
