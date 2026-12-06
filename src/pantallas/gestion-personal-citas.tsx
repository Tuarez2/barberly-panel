// /equipo/:membresiaId/citas (ADM-09, ADM-08; Figma 23:2168): citas futuras de un barbero, con
// Reasignar en cada fila y acceso al detalle. GET /barberias/:id/citas con estado PENDIENTE y
// CONFIRMADA desde hoy (zona de la barbería), paginado.
import { CalendarX } from 'lucide-react';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';

import { useCitas, useDetalleCita } from '@/api/citas';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { AvisoError } from '@/componentes/aviso-error';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/componentes/ui/sheet';
import { Skeleton } from '@/componentes/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/componentes/ui/table';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { aFechaHoraLocal, hoyEnBarberia } from '@/utilidades/zona-horaria';

import { InsigniaEstado } from './agenda-estado';
import { etiquetaFecha } from './agenda-utilidades';
import { ReasignarCita } from './cita-reasignar';
import { esCitaPersonal } from './cita-utilidades';

const t = textos.citasBarbero;
const ESTADOS_FUTUROS = ['PENDIENTE', 'CONFIRMADA'] as const;
// La API pide `hasta`; "futuras" no tiene tope, así que se usa un horizonte largo.
const ANIOS_DE_HORIZONTE = 5;

function paginaInicial(estado: unknown): number {
  const pagina = (estado as { pagina?: unknown } | null)?.pagina;
  return typeof pagina === 'number' && pagina >= 1 ? pagina : 1;
}

function ReasignarDesdeLista({
  citaId,
  zona,
  barberiaId,
  alCerrar,
}: {
  citaId: string;
  zona: string;
  barberiaId: string;
  alCerrar: () => void;
}) {
  const cita = useDetalleCita(citaId);
  let cuerpo: React.ReactNode;
  if (cita.isError) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void cita.refetch()}
      />
    );
  } else if (!cita.data) {
    cuerpo = (
      <div className="grid gap-3" role="status" aria-label={t.cargandoCita}>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  } else if (!esCitaPersonal(cita.data)) {
    cuerpo = <p role="alert">{t.error}</p>;
  } else {
    cuerpo = (
      <ReasignarCita
        cita={cita.data}
        zona={zona}
        barberiaId={barberiaId}
        alCerrar={alCerrar}
        alVolver={alCerrar}
      />
    );
  }
  return (
    <Sheet open onOpenChange={(abierto) => (abierto ? undefined : alCerrar())}>
      <SheetContent lado="derecha" etiquetaCerrar={t.cerrar}>
        {cita.data && esCitaPersonal(cita.data) ? null : (
          <>
            <SheetTitle>{textos.cita.reasignarTitulo}</SheetTitle>
            <SheetDescription className="sr-only">{textos.cita.reasignarTitulo}</SheetDescription>
          </>
        )}
        {cuerpo}
      </SheetContent>
    </Sheet>
  );
}

function ListaCitas({
  barberiaId,
  barberoId,
  zona,
}: {
  barberiaId: string;
  barberoId: string;
  zona: string;
}) {
  const navegar = useNavigate();
  const [pagina, setPagina] = useState(1);
  const [reasignando, setReasignando] = useState<string | null>(null);
  const desde = hoyEnBarberia(zona);
  // Aritmética de calendario sobre una fecha local (AAAA-MM-DD): UTC evita desfases de zona.
  const hasta = DateTime.fromISO(desde, { zone: 'UTC' })
    .plus({ years: ANIOS_DE_HORIZONTE })
    .toFormat('yyyy-MM-dd');
  const consulta = useCitas(barberiaId, {
    desde,
    hasta,
    barberoId,
    estado: ESTADOS_FUTUROS,
    pagina,
  });

  if (consulta.isError) {
    return (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void consulta.refetch()}
      />
    );
  }
  if (!consulta.data) {
    return (
      <div className="grid gap-2" role="status" aria-label={t.cargando}>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }
  const { datos, meta } = consulta.data;
  if (datos.length === 0) return <EstadoVacio icono={CalendarX} texto={t.vacio} />;
  const paginas = Math.max(1, Math.ceil(meta.total / Math.max(meta.limite, 1)));
  const columnas = textos.agenda.columnas;

  return (
    <>
      <div className="overflow-x-auto rounded-tarjeta border border-borde bg-superficie">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{columnas.cliente}</TableHead>
              <TableHead>{columnas.fecha}</TableHead>
              <TableHead>{columnas.servicio}</TableHead>
              <TableHead>{columnas.estado}</TableHead>
              <TableHead>
                <span className="sr-only">{textos.cita.titulo}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {datos.map((cita) => {
              const cliente = cita.cliente.nombre ?? textos.agenda.sinNombre;
              const inicio = aFechaHoraLocal(cita.iniciaEn, zona);
              return (
                <TableRow key={cita.id}>
                  <TableCell>
                    <button
                      type="button"
                      aria-label={t.abrirDetalle(cliente)}
                      onClick={() => void navegar(`/agenda/citas/${cita.id}`)}
                      className={cn(
                        tipografia.cuerpoFuerte,
                        'min-h-11 cursor-pointer rounded-chico text-left text-tinta outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring',
                      )}
                    >
                      {cliente}
                    </button>
                  </TableCell>
                  <TableCell>
                    {etiquetaFecha(inicio.fecha, 'DIA')} · {inicio.hora}
                  </TableCell>
                  <TableCell>{cita.servicio.nombre}</TableCell>
                  <TableCell>
                    <InsigniaEstado estado={cita.estado} />
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={t.reasignarDe(cliente)}
                      onClick={() => setReasignando(cita.id)}
                    >
                      {t.reasignar}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {paginas > 1 ? (
        <nav
          className="flex items-center justify-end gap-3"
          aria-label={textos.agenda.pagina(meta.pagina, paginas)}
        >
          <Button
            type="button"
            variant="outline"
            disabled={meta.pagina <= 1}
            onClick={() => setPagina(meta.pagina - 1)}
          >
            {textos.agenda.paginaAnterior}
          </Button>
          <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {textos.agenda.pagina(meta.pagina, paginas)}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={meta.pagina >= paginas}
            onClick={() => setPagina(meta.pagina + 1)}
          >
            {textos.agenda.paginaSiguiente}
          </Button>
        </nav>
      ) : null}
      {reasignando ? (
        <ReasignarDesdeLista
          citaId={reasignando}
          zona={zona}
          barberiaId={barberiaId}
          alCerrar={() => setReasignando(null)}
        />
      ) : null}
    </>
  );
}

export function GestionPersonalCitas() {
  const { membresiaId } = useParams();
  const { state } = useLocation();
  const { barberiaId } = useBarberiaActiva();
  const personal = usePersonal(paginaInicial(state));
  const barberia = useBarberiaGestion();
  const zona = barberia.data?.zonaHoraria;
  const elemento = personal.data?.datos.find((p) => p.membresiaId === membresiaId);
  const nombre = elemento ? (elemento.barbero?.nombreVisible ?? elemento.usuario.nombre) : null;

  let cuerpo: React.ReactNode;
  if (personal.isError || barberia.isError) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => {
          void personal.refetch();
          void barberia.refetch();
        }}
      />
    );
  } else if (!personal.data || !zona || !barberiaId) {
    cuerpo = (
      <div className="grid gap-2" role="status" aria-label={t.cargando}>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  } else if (!elemento) {
    cuerpo = <AvisoError mensaje={t.noEncontrado} />;
  } else if (!elemento.barbero) {
    cuerpo = <AvisoError mensaje={t.sinBarbero} />;
  } else {
    cuerpo = <ListaCitas barberiaId={barberiaId} barberoId={elemento.barbero.id} zona={zona} />;
  }

  return (
    <Pagina
      titulo={nombre ? `${t.titulo}: ${nombre}` : t.titulo}
      ancho="ancho"
      migas={[
        { texto: textos.panel.equipo, ruta: '/equipo' },
        { texto: nombre ?? textos.migas.detalle, ruta: `/equipo/${membresiaId}` },
        { texto: t.titulo },
      ]}
    >
      {cuerpo}
    </Pagina>
  );
}
