// Ruta /agenda (AGE-01 a AGE-05, ADM-08, AGE-11; Figma 17:1068): vistas Día, Semana y Lista con la
// fecha y los filtros en la URL (?vista=&fecha=&barbero=&estado=). Todo en la zona de la barbería.
import { useQueryClient } from '@tanstack/react-query';
import { CalendarX, Monitor, Plus } from 'lucide-react';
import { DateTime } from 'luxon';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router';

import { useAgenda } from '@/api/citas';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { AvisoActualizacionFallida } from '@/componentes/aviso-actualizacion-fallida';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import {
  clasificarFalloActualizacion,
  useActualizacionVisible,
} from '@/utilidades/usar-actualizacion-visible';
import { hoyEnBarberia, rangoSemana } from '@/utilidades/zona-horaria';

import { type BarberoColumna, BotonFiltros, NavegacionFecha } from './agenda-controles';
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
  const clienteConsultas = useQueryClient();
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

  const refrescarAgenda = () => {
    if (!barberiaId) return;
    if (vista === 'LISTA') {
      const clave = ['barberias', barberiaId, 'citas'] as const;
      if (clienteConsultas.isFetching({ queryKey: clave }) === 0) {
        void clienteConsultas.refetchQueries({ queryKey: clave, type: 'active' });
      }
    } else {
      const clave = ['barberias', barberiaId, 'agenda'] as const;
      if (clienteConsultas.isFetching({ queryKey: clave }) === 0) {
        void clienteConsultas.refetchQueries({ queryKey: clave, type: 'active' });
      }
    }
  };

  // D-156 (ajuste 2): refresco cada 30 s solo con pestaña visible, limitado a agenda/citas de la
  // barbería (nunca invalida ['citas', id] ni solapa peticiones en curso).
  useActualizacionVisible(refrescarAgenda, { activo: Boolean(barberiaId && zona) });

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

  // Ajuste 1: conserva los datos visibles de Agenda solo ante fallo de red, 5xx o 429.
  const motivoFalloAgenda =
    consultaAgenda && agenda.isError ? clasificarFalloActualizacion(agenda.error) : null;
  const conservarAgenda = Boolean(agenda.data && (!agenda.isError || motivoFalloAgenda !== null));
  const datosAgenda = conservarAgenda ? agenda.data : undefined;

  const diaActual = datosAgenda?.dias.find((d) => d.fecha === fecha);
  const barberosDia = diaActual?.barberos ?? [];

  // Para el filtro de barberos incluimos los activos y cualquier barbero de dia.barberos (ej. INACTIVO con citas).
  const barberosFiltro: BarberoColumna[] = [
    ...barberos,
    ...barberosDia
      .filter((b) => !barberos.some((a) => a.id === b.barberoId))
      .map((b) => ({ id: b.barberoId, nombre: b.nombreVisible, urlFoto: b.urlFoto })),
  ];

  let cuerpo: React.ReactNode;
  if (
    !barberiaId ||
    barberia.isError ||
    personal.isError ||
    (consultaAgenda && agenda.isError && !datosAgenda)
  ) {
    cuerpo = (
      <EstadoError mensaje={t.error} textoReintentar={t.reintentar} alReintentar={reintentar} />
    );
  } else if (!zona || !personal.data || (consultaAgenda && !datosAgenda)) {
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
  } else if (vista === 'DIA' && datosAgenda) {
    // Ajuste 8: "Invitar barbero" solo si la API no devuelve ningún barbero para ese día;
    // un barbero INACTIVO con citas debe verse aunque no quede ninguno activo.
    if (barberosDia.length === 0) {
      cuerpo = (
        <EstadoVacio
          icono={CalendarX}
          texto={t.sinBarberos}
          textoAccion={t.invitarBarbero}
          alAccion={() => void navegar('/equipo/invitar')}
          varianteAccion="outline"
        />
      );
    } else {
      const columnas = barberoId
        ? barberosDia.filter((b) => b.barberoId === barberoId)
        : barberosDia;
      if (columnas.length === 0) {
        cuerpo = (
          <div data-testid="agenda-barbero-sin-dia">
            <EstadoVacio
              icono={CalendarX}
              texto={t.barberoSinAgendaDia}
              textoAccion={t.verTodosBarberos}
              alAccion={() => cambiar({ barberoId: null })}
              varianteAccion="outline"
            />
          </div>
        );
      } else {
        const diaSemana = DateTime.fromISO(fecha, { zone: 'UTC' }).weekday % 7;
        const horarioDia = barberia.data?.horarios?.find((h) => h.diaSemana === diaSemana) ?? null;
        cuerpo = (
          <AgendaDia
            barberiaId={barberiaId}
            fecha={fecha}
            hoy={hoy}
            zona={zona}
            barberos={columnas}
            dia={diaActual}
            horarioDia={horarioDia}
            estado={estado}
            esHoy={fecha === hoy}
            alRegistrar={registrar}
            alAbrirCita={irACita}
            alVencerAnticipo={refrescarAgenda}
          />
        );
      }
    }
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
  } else if (datosAgenda) {
    cuerpo = (
      <AgendaSemana
        fecha={fecha}
        zona={zona}
        hoy={hoy}
        agenda={datosAgenda}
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
        {consultaAgenda && agenda.isError && datosAgenda && motivoFalloAgenda ? (
          <AvisoActualizacionFallida
            motivo={motivoFalloAgenda}
            actualizadoEn={agenda.dataUpdatedAt}
            zonaHoraria={zona}
          />
        ) : null}
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
          {fecha ? (
            <NavegacionFecha
              fecha={fecha}
              vista={vista}
              alMover={(sentido) => cambiar({ fecha: moverFecha(fecha, vista, sentido) })}
              alIrAHoy={() => cambiar({ fecha: hoy })}
            />
          ) : (
            <Skeleton
              aria-hidden="true"
              data-testid="esqueleto-navegacion-fecha"
              className="h-11 w-64 max-w-full"
            />
          )}
          <BotonFiltros
            barberos={barberosFiltro}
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
