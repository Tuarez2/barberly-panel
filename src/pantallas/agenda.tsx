// Ruta /agenda (AGE-01 a AGE-05, ADM-08, AGE-11; Figma 17:1068): vistas Día, Semana y Lista con la
// fecha y los filtros en la URL (?vista=&fecha=&barbero=&estado=). Todo en la zona de la barbería.
import { CalendarX, Monitor, Plus } from 'lucide-react';
import { DateTime } from 'luxon';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';

import { useAgenda } from '@/api/citas';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { hoyEnBarberia, rangoSemana } from '@/utilidades/zona-horaria';

import {
  type BarberoColumna,
  BotonFiltros,
  NavegacionFecha,
  SelectorVista,
} from './agenda-controles';
import { AgendaDia } from './agenda-dia';
import { AgendaLista } from './agenda-lista';
import { AgendaSemana } from './agenda-semana';
import {
  aParametros,
  leerParametros,
  moverFecha,
  type ParametrosAgenda,
} from './agenda-utilidades';

const t = textos.agenda;

function Esqueleto() {
  return (
    <div className="grid gap-3" role="status" aria-label={t.cargando}>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export function Agenda() {
  const { barberiaId } = useBarberiaActiva();
  const navegar = useNavigate();
  const { search } = useLocation();
  const [params, setParams] = useSearchParams();
  const barberia = useBarberiaGestion();
  const personal = usePersonal();
  const zona = barberia.data?.zonaHoraria;
  const hoy = zona ? hoyEnBarberia(zona) : '';
  const actual = leerParametros(params, hoy);
  const { vista, fecha, barberoId, estado } = actual;

  const cambiar = (cambios: Partial<ParametrosAgenda>) =>
    setParams(aParametros({ ...actual, ...cambios }));

  const consultaAgenda =
    vista === 'LISTA' || !zona ? null : vista === 'DIA' ? { fecha } : rangoSemana(fecha, zona);
  const agenda = useAgenda(consultaAgenda ? barberiaId : null, consultaAgenda ?? {});

  const barberos: BarberoColumna[] = (personal.data?.datos ?? [])
    .filter((p) => p.estado === 'ACTIVO' && p.barbero !== null)
    .map((p) => ({
      id: p.barbero!.id,
      nombre: p.barbero!.nombreVisible,
      urlFoto: p.barbero!.urlFoto,
    }));

  const irACita = (id: string) => void navegar({ pathname: `/agenda/citas/${id}`, search });
  const registrar = (barbero: string, hora: string) => {
    const destino = new URLSearchParams({ barberoId: barbero, fecha, hora });
    void navegar(`/agenda/citas/nueva?${destino.toString()}`);
  };

  const reintentar = () => {
    void barberia.refetch();
    void personal.refetch();
    if (consultaAgenda) void agenda.refetch();
  };

  let cuerpo: React.ReactNode;
  if (!barberiaId || barberia.isError || personal.isError || (consultaAgenda && agenda.isError)) {
    cuerpo = (
      <EstadoError mensaje={t.error} textoReintentar={t.reintentar} alReintentar={reintentar} />
    );
  } else if (!zona || !personal.data || (consultaAgenda && !agenda.data)) {
    cuerpo = <Esqueleto />;
  } else if (vista === 'LISTA') {
    cuerpo = (
      <AgendaLista
        key={`${fecha}|${barberoId}|${estado}`}
        barberiaId={barberiaId}
        fecha={fecha}
        zona={zona}
        barberoId={barberoId}
        estado={estado}
        alAbrirCita={irACita}
      />
    );
  } else if (barberos.length === 0) {
    cuerpo = (
      <EstadoVacio
        icono={CalendarX}
        texto={t.sinBarberos}
        textoAccion={t.invitarBarbero}
        alAccion={() => void navegar('/equipo/invitar')}
        varianteAccion="outline"
      />
    );
  } else if (vista === 'DIA' && agenda.data) {
    const columnas = barberoId ? barberos.filter((b) => b.id === barberoId) : barberos;
    const diaSemana = DateTime.fromISO(fecha, { zone: 'UTC' }).weekday % 7;
    const horarioDia = barberia.data?.horarios?.find((h) => h.diaSemana === diaSemana) ?? null;
    cuerpo = (
      <AgendaDia
        fecha={fecha}
        zona={zona}
        barberos={columnas}
        dia={agenda.data.dias.find((d) => d.fecha === fecha)}
        horarioDia={horarioDia}
        estado={estado}
        esHoy={fecha === hoy}
        alRegistrar={registrar}
        alAbrirCita={irACita}
      />
    );
  } else if (agenda.data) {
    cuerpo = (
      <AgendaSemana
        fecha={fecha}
        zona={zona}
        hoy={hoy}
        agenda={agenda.data}
        barberoId={barberoId}
        estado={estado}
        alAbrirDia={(dia) => cambiar({ vista: 'DIA', fecha: dia })}
        alAbrirCita={irACita}
      />
    );
  }

  return (
    <>
      <Pagina
        titulo={t.titulo}
        ancho="ancho"
        acciones={
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline">
              <Link to="/tablero" data-testid="enlace-modo-tv">
                <Monitor aria-hidden="true" strokeWidth={1.75} />
                {t.modoTv}
              </Link>
            </Button>
            <Button type="button" onClick={() => void navegar('/agenda/citas/nueva')}>
              <Plus aria-hidden="true" strokeWidth={1.75} />
              {t.registrar}
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <SelectorVista vista={vista} alCambiar={(v) => cambiar({ vista: v })} />
            <NavegacionFecha
              fecha={fecha}
              vista={vista}
              alMover={(sentido) => cambiar({ fecha: moverFecha(fecha, vista, sentido) })}
              alIrAHoy={() => cambiar({ fecha: hoy })}
            />
          </div>
          <BotonFiltros
            barberos={barberos}
            barberoId={barberoId}
            estado={estado}
            alCambiarBarbero={(id) => cambiar({ barberoId: id })}
            alCambiarEstado={(e) => cambiar({ estado: e })}
            alLimpiar={() => cambiar({ barberoId: null, estado: null })}
          />
        </div>
        {cuerpo}
      </Pagina>
      <Outlet />
    </>
  );
}
