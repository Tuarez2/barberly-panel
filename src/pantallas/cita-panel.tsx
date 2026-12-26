// Detalle de cita en panel lateral sobre la Agenda (AGE-03, AGE-04, ADM-09; Figma 17:1190, 23:1951):
// rutas /agenda/citas/:id y /agenda/citas/:id/reasignar. Cerrar vuelve a /agenda con ?vista&fecha&
// filtros y devuelve el foco a la cita que lo abrió.
import { useState } from 'react';
import { useLocation, useMatch, useNavigate, useParams } from 'react-router';

import { useDetalleCita } from '@/api/citas';
import { useBarberiaGestion } from '@/api/gestion';
import { ErrorApi } from '@/api/cliente';
import { EstadoError } from '@/componentes/estado-error';
import { Button } from '@/componentes/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/componentes/ui/sheet';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';

import { CambiarServicioCita } from './cita-cambiar-servicio';
import { ContenidoCita } from './cita-contenido';
import { ReasignarCita } from './cita-reasignar';
import { esCitaPersonal } from './cita-utilidades';

const t = textos.cita;

export function CitaPanel() {
  const { id = '' } = useParams();
  const { barberiaId } = useBarberiaActiva();
  const navegar = useNavigate();
  const { search } = useLocation();
  const enReasignar = useMatch('/agenda/citas/:id/reasignar') !== null;
  const enCambiarServicio = useMatch('/agenda/citas/:id/cambiar-servicio') !== null;
  const cita = useDetalleCita(id);
  const barberia = useBarberiaGestion();
  // El elemento que tenía el foco al abrir (la cita pulsada) se captura antes de que el Sheet lo mueva.
  const [apertura] = useState<Element | null>(() => document.activeElement);
  // D-156 (ajuste 5): solo el valor exacto desde=resumen vuelve al Resumen al cerrar; cualquier otro se ignora.
  const desdeResumen = new URLSearchParams(search).get('desde') === 'resumen';

  const cerrar = () => {
    if (desdeResumen) {
      // replace evita que pulsar Atrás en el navegador reabra la cita en bucle.
      void navegar('/resumen', { replace: true, state: { enfocarCitaId: id } });
    } else {
      void navegar({ pathname: '/agenda', search });
    }
  };
  const irADetalle = () => void navegar({ pathname: `/agenda/citas/${id}`, search });
  const irAReasignar = () => void navegar({ pathname: `/agenda/citas/${id}/reasignar`, search });
  const irACambiarServicio = () =>
    void navegar({ pathname: `/agenda/citas/${id}/cambiar-servicio`, search });

  function devolverFoco(evento: Event) {
    evento.preventDefault();
    if (desdeResumen) return;
    const opener =
      apertura instanceof HTMLElement && apertura.isConnected && apertura !== document.body
        ? apertura
        : document.querySelector<HTMLElement>(`[data-cita-id="${CSS.escape(id)}"]`);
    opener?.focus();
  }

  const zona = barberia.data?.zonaHoraria;
  let cuerpo: React.ReactNode;
  if (cita.isError) {
    const noExiste = cita.error instanceof ErrorApi && cita.error.codigo === 'NO_ENCONTRADO';
    cuerpo = noExiste ? (
      <div role="alert" className="grid gap-3 py-6">
        <p className="cuerpo text-tinta">{t.noEncontrada}</p>
        <Button variant="outline" onClick={cerrar}>
          {textos.agenda.volver}
        </Button>
      </div>
    ) : (
      <EstadoError
        mensaje={t.error}
        textoReintentar={textos.agenda.reintentar}
        alReintentar={() => void cita.refetch()}
      />
    );
  } else if (!cita.data || !zona || !barberiaId) {
    cuerpo = barberia.isError ? (
      <EstadoError
        mensaje={t.error}
        textoReintentar={textos.agenda.reintentar}
        alReintentar={() => void barberia.refetch()}
      />
    ) : (
      <div className="grid gap-3" role="status" aria-label={t.cargando}>
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  } else if (!esCitaPersonal(cita.data)) {
    cuerpo = (
      <p role="alert" className="cuerpo text-tinta">
        {t.noEncontrada}
      </p>
    );
  } else if (enReasignar) {
    cuerpo = (
      <ReasignarCita
        cita={cita.data}
        zona={zona}
        barberiaId={barberiaId}
        alCerrar={cerrar}
        alVolver={irADetalle}
      />
    );
  } else if (enCambiarServicio) {
    cuerpo = (
      <CambiarServicioCita
        cita={cita.data}
        zona={zona}
        barberiaId={barberiaId}
        alVolver={irADetalle}
      />
    );
  } else {
    cuerpo = (
      <ContenidoCita
        cita={cita.data}
        zona={zona}
        barberiaId={barberiaId}
        alCerrar={cerrar}
        alReasignar={irAReasignar}
        alCambiarServicio={irACambiarServicio}
      />
    );
  }

  const conTitulo = !cita.data || cita.isError || !zona || !esCitaPersonal(cita.data);
  return (
    <Sheet open onOpenChange={(abierto) => (abierto ? undefined : cerrar())}>
      <SheetContent lado="derecha" etiquetaCerrar={t.cerrar} onCloseAutoFocus={devolverFoco}>
        {conTitulo ? (
          <>
            <SheetTitle>{t.titulo}</SheetTitle>
            <SheetDescription className="sr-only">{t.titulo}</SheetDescription>
          </>
        ) : null}
        {cuerpo}
      </SheetContent>
    </Sheet>
  );
}
