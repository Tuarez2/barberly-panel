// Reasignar cita (ADM-09, RN-PNL-B, D-64; Figma 23:1951): barberos que ofrecen el servicio; los que
// no están libres a esa hora aparecen deshabilitados con su motivo visible.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { invalidarAgenda, useReasignarCita } from '@/api/citas';
import { useBarberosBarberia, useDisponibilidadBarberos } from '@/api/citas-detalle';
import { type CitaPersonal, MAXIMO_MOTIVO_REASIGNACION } from '@/api/contrato';
import { avisarExito } from '@/componentes/avisos';
import { EstadoError } from '@/componentes/estado-error';
import { Button } from '@/componentes/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@/componentes/ui/sheet';
import { Textarea } from '@/componentes/ui/textarea';
import { textos } from '@/textos';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { codigoError, horarioDe, textoError } from './cita-utilidades';

const t = textos.cita;

interface Props {
  cita: CitaPersonal;
  zona: string;
  barberiaId: string;
  alCerrar: () => void;
  alVolver: () => void;
}

export function ReasignarCita({ cita, zona, barberiaId, alCerrar, alVolver }: Props) {
  const cliente = useQueryClient();
  const barberos = useBarberosBarberia(barberiaId);
  const lista = barberos.data ?? [];
  const consultables = lista.filter(
    (b) => b.id !== cita.barbero.id && b.servicios.includes(cita.servicio.id),
  );
  const fecha = aFechaHoraLocal(cita.iniciaEn, zona).fecha;
  const disponibilidad = useDisponibilidadBarberos(
    barberiaId,
    cita.servicio.id,
    fecha,
    consultables.map((b) => b.id),
  );
  const reasignar = useReasignarCita(barberiaId);
  const [elegido, setElegido] = useState<string | null>(null);
  const [motivo, setMotivo] = useState('');
  const [problema, setProblema] = useState<string | null>(null);

  // Motivo por el que un barbero no se puede elegir, o null si está libre.
  function motivoDeshabilitado(id: string, servicios: string[]): string | null {
    if (id === cita.barbero.id) return t.motivoActual;
    if (!servicios.includes(cita.servicio.id)) return t.noOfreceServicio;
    const consulta = disponibilidad[consultables.findIndex((b) => b.id === id)];
    if (!consulta || consulta.isPending) return t.comprobando;
    if (consulta.isError) return t.sinComprobar;
    const libre = consulta.data?.horarios.some(
      (h) => Date.parse(h.iniciaEn) === Date.parse(cita.iniciaEn),
    );
    return libre ? null : t.ocupado;
  }

  function confirmar() {
    if (!elegido) return setProblema(t.elegirBarbero);
    setProblema(null);
    const limpio = motivo.trim();
    reasignar.mutate(
      { citaId: cita.id, entrada: { barberoId: elegido, ...(limpio ? { motivo: limpio } : {}) } },
      {
        onSuccess: () => {
          avisarExito(t.reasignadaHecha);
          alCerrar();
        },
        onError: (e) => {
          setProblema(textoError(e));
          if (codigoError(e) === 'TRANSICION_INVALIDA') void invalidarAgenda(cliente, barberiaId);
        },
      },
    );
  }

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t.reasignarTitulo}</SheetTitle>
        <SheetDescription>
          {cita.servicio.nombre} · {horarioDe(cita, zona).texto}. {t.reasignarNota}
        </SheetDescription>
      </SheetHeader>
      {barberos.isError ? (
        <EstadoError
          mensaje={t.error}
          textoReintentar={textos.agenda.reintentar}
          alReintentar={() => void barberos.refetch()}
        />
      ) : (
        <fieldset className="grid gap-2" disabled={barberos.isPending}>
          <legend className="cuerpo-fuerte mb-1 text-tinta">{t.barberoNuevo}</legend>
          {lista.map((b) => {
            const razon = motivoDeshabilitado(b.id, b.servicios);
            return (
              <label
                key={b.id}
                className="flex min-h-11 items-start gap-3 rounded-chico border border-borde p-3"
              >
                <input
                  type="radio"
                  name="barbero-nuevo"
                  value={b.id}
                  disabled={razon !== null}
                  checked={elegido === b.id}
                  aria-describedby={razon ? `razon-${b.id}` : undefined}
                  onChange={() => setElegido(b.id)}
                  className="mt-1"
                />
                <span className="grid">
                  <span
                    className={razon ? 'cuerpo text-texto-secundario' : 'cuerpo-fuerte text-tinta'}
                  >
                    {b.nombreVisible}
                  </span>
                  {razon ? (
                    <span id={`razon-${b.id}`} className="texto-chico text-texto-secundario">
                      {razon}
                    </span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      <div className="grid gap-1">
        <label htmlFor="motivo-reasignar" className="cuerpo-fuerte text-tinta">
          {t.motivoOpcional}
        </label>
        <Textarea
          id="motivo-reasignar"
          value={motivo}
          maxLength={MAXIMO_MOTIVO_REASIGNACION}
          onChange={(e) => setMotivo(e.target.value)}
        />
      </div>
      {problema ? (
        <p role="alert" className="texto-chico text-error">
          {problema}
        </p>
      ) : null}
      <div className="mt-auto grid gap-2 border-t border-borde pt-4">
        <Button disabled={reasignar.isPending} onClick={confirmar}>
          {t.reasignarConfirmar}
        </Button>
        <Button variant="outline" onClick={alVolver}>
          {t.volverDetalle}
        </Button>
      </div>
    </>
  );
}
