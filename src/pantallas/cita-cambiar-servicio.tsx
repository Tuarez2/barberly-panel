// Cambiar servicio de una cita CONFIRMADA desde el panel (O6, E4D.H, T10.39, D-83, RN-23, RN-36).
// Muestra los servicios activos que ofrece el barbero asignado, con precio y duración; bloquea el
// servicio actual y los que tengan precio menor al anticipo ya pagado.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { invalidarAgenda, useCambiarServicioCita } from '@/api/citas';
import { useBarberosBarberia } from '@/api/citas-detalle';
import type { CitaPersonal } from '@/api/contrato';
import { useServiciosGestion } from '@/api/servicios';
import { avisarExito } from '@/componentes/avisos';
import { EstadoError } from '@/componentes/estado-error';
import { Button } from '@/componentes/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@/componentes/ui/sheet';
import { textos } from '@/textos';

import { codigoError, horarioDe, textoErrorCambioServicio } from './cita-utilidades';

const t = textos.cita;

interface Props {
  cita: CitaPersonal;
  zona: string;
  barberiaId: string;
  alVolver: () => void;
}

function centavos(precio: string): number {
  const [entero = '0', dec = '0'] = precio.split('.');
  return Number(entero) * 100 + Number(dec.padEnd(2, '0').slice(0, 2));
}

export function CambiarServicioCita({ cita, zona, barberiaId, alVolver }: Props) {
  const cliente = useQueryClient();
  const servicios = useServiciosGestion();
  const barberos = useBarberosBarberia(barberiaId);
  const cambiar = useCambiarServicioCita(barberiaId);
  const [elegido, setElegido] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);

  const barbero = (barberos.data ?? []).find((b) => b.id === cita.barbero.id);
  const idsOfrecidos = new Set(barbero?.servicios ?? []);
  const serviciosOfrecidos = (servicios.data ?? []).filter(
    (s) => s.activo && (barbero === undefined || idsOfrecidos.has(s.id)),
  );
  const otrosDisponibles = serviciosOfrecidos.filter((s) => s.id !== cita.servicio.id);
  const anticipoCentavos = cita.anticipoPagado ? centavos(cita.anticipoPagado) : 0;

  function razonDeshabilitado(servicioId: string, precio: string): string | null {
    if (servicioId === cita.servicio.id) return t.servicioActual;
    if (cita.anticipoPagado && centavos(precio) < anticipoCentavos) {
      return t.anticipoSuperaServicio(cita.anticipoPagado);
    }
    return null;
  }

  function confirmar() {
    if (!elegido) return setProblema(t.elegirServicio);
    setProblema(null);
    cambiar.mutate(
      { citaId: cita.id, entrada: { servicioId: elegido } },
      {
        onSuccess: () => {
          avisarExito(t.servicioCambiadoHecho);
          alVolver();
        },
        onError: (e) => {
          setProblema(textoErrorCambioServicio(e, cita.terminaEn));
          if (codigoError(e) === 'TRANSICION_INVALIDA') void invalidarAgenda(cliente, barberiaId);
        },
      },
    );
  }

  const cargando = servicios.isPending || barberos.isPending;
  const hayError = servicios.isError || barberos.isError;

  return (
    <>
      <SheetHeader>
        <SheetTitle>{t.cambiarServicioTitulo}</SheetTitle>
        <SheetDescription>
          {cita.barbero.nombreVisible} · {horarioDe(cita, zona).texto}. {t.cambiarServicioNota}
        </SheetDescription>
      </SheetHeader>
      {cita.anticipoPagado ? (
        <p className="texto-chico rounded-chico border border-borde bg-fondo px-3 py-2 text-texto-secundario">
          {t.anticipoDescuentoNota(cita.anticipoPagado)}
        </p>
      ) : null}
      {hayError ? (
        <EstadoError
          mensaje={t.error}
          textoReintentar={textos.agenda.reintentar}
          alReintentar={() => {
            void servicios.refetch();
            void barberos.refetch();
          }}
        />
      ) : !cargando && otrosDisponibles.length === 0 ? (
        <p className="cuerpo text-texto-secundario">{t.sinOtrosServicios}</p>
      ) : (
        <fieldset className="grid gap-2" disabled={cargando}>
          <legend className="cuerpo-fuerte mb-1 text-tinta">{t.servicioNuevo}</legend>
          {serviciosOfrecidos.map((s) => {
            const razon = razonDeshabilitado(s.id, s.precio);
            return (
              <label
                key={s.id}
                className="flex min-h-11 items-start gap-3 rounded-chico border border-borde p-3"
              >
                <input
                  type="radio"
                  name="servicio-nuevo"
                  value={s.id}
                  disabled={razon !== null}
                  checked={elegido === s.id}
                  aria-describedby={razon ? `razon-srv-${s.id}` : undefined}
                  onChange={() => {
                    setElegido(s.id);
                    setProblema(null);
                  }}
                  className="mt-1"
                />
                <span className="grid flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={
                        razon ? 'cuerpo text-texto-secundario' : 'cuerpo-fuerte text-tinta'
                      }
                    >
                      {s.nombre}
                    </span>
                    <span className="cuerpo-fuerte text-tinta">${s.precio}</span>
                  </span>
                  <span className="texto-chico text-texto-secundario">
                    {t.minutos(s.duracionMinutos)}
                  </span>
                  {razon ? (
                    <span id={`razon-srv-${s.id}`} className="texto-chico text-texto-secundario">
                      {razon}
                    </span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
      {problema ? (
        <p role="alert" className="texto-chico text-error">
          {problema}
        </p>
      ) : null}
      <div className="mt-auto grid gap-2 border-t border-borde pt-4">
        <Button
          disabled={cambiar.isPending || cargando || otrosDisponibles.length === 0}
          onClick={confirmar}
        >
          {t.cambiarServicioConfirmar}
        </Button>
        <Button variant="outline" onClick={alVolver}>
          {t.volverDetalle}
        </Button>
      </div>
    </>
  );
}
