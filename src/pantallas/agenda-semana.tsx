// Vista Semana de la Agenda (AGE-03): 7 días (lunes a domingo) con las citas resumidas.
import { CalendarX } from 'lucide-react';
import { DateTime } from 'luxon';

import type { Agenda, CitaAgenda, EstadoCita } from '@/api/contrato';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { MarcaClienteInsignia } from '@/componentes/marca-cliente';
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
    <ol
      data-testid="agenda-semana"
      className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7"
    >
      {dias.map((dia) => {
        const citas = porDia.get(dia) ?? [];
        return (
          <li
            key={dia}
            data-testid={`dia-${dia}`}
            className={cn(
              'grid min-w-0 content-start gap-2 rounded-tarjeta border bg-superficie p-3',
              dia === hoy ? 'border-2 border-acento' : 'border-borde',
            )}
          >
            <button
              type="button"
              aria-label={t.verDia(etiquetaDiaCorta(dia))}
              onClick={() => alAbrirDia(dia)}
              className={cn(
                tipografia.cuerpoFuerte,
                'min-h-11 min-w-0 cursor-pointer truncate rounded-chico text-left text-tinta capitalize outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring',
              )}
            >
              {etiquetaDiaCorta(dia)}
            </button>
            {citas.length === 0 ? (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.sinCitasDiaSemana}
              </p>
            ) : (
              <ul className="grid min-w-0 gap-2">
                {citas.map((cita) => {
                  const cliente = cita.cliente.nombre ?? t.sinNombre;
                  const inicio = horaLocal(cita.iniciaEn, zona);
                  const textoMarca = cita.marcaCliente ? t.marcasCliente[cita.marcaCliente] : null;
                  const textoEstado = textoMarca
                    ? `${t.estados[cita.estado]}, ${textoMarca}`
                    : t.estados[cita.estado];
                  return (
                    <li key={cita.id} className="min-w-0">
                      <button
                        type="button"
                        aria-label={t.citaEtiqueta(
                          cliente,
                          cita.servicio.nombre,
                          cita.barbero.nombreVisible,
                          inicio,
                          horaLocal(cita.terminaEn, zona),
                          textoEstado,
                        )}
                        onClick={() => alAbrirCita(cita.id)}
                        data-cita-id={cita.id}
                        className="grid min-h-11 w-full min-w-0 cursor-pointer gap-1 rounded-chico border border-borde bg-fondo px-2 py-1 text-left transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none hover:bg-borde/40 focus-visible:ring-3 focus-visible:ring-ring"
                      >
                        <span
                          className={cn(
                            tipografia.textoChico,
                            'block min-w-0 truncate font-semibold text-tinta',
                          )}
                        >
                          {inicio} · {cliente}
                        </span>
                        <span
                          className={cn(
                            tipografia.textoChico,
                            'block min-w-0 truncate text-texto-secundario',
                          )}
                        >
                          {cita.servicio.nombre} · {cita.barbero.nombreVisible}
                        </span>
                        <span className="flex min-w-0 flex-wrap items-center gap-1">
                          <InsigniaEstado
                            estado={cita.estado}
                            className="min-w-0 shrink whitespace-normal"
                          />
                          <MarcaClienteInsignia marca={cita.marcaCliente} compacta />
                        </span>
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
