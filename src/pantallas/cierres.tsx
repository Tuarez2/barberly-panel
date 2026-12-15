// /horarios/cierres (ADM-07, AGE-08, AGE-09, RN-26; nodo 23:2063): próximos cierres desde hoy en la
// zona de la barbería, paginados, con filtro por barbero, Editar y Quitar con confirmación; arriba,
// los bloqueos por aprobar (D-80).
import { CalendarOff, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { LIMITE_BLOQUEOS, LIMITE_BLOQUEOS_MAXIMO, useBloqueos } from '@/api/bloqueos';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { hoyEnBarberia } from '@/utilidades/zona-horaria';

import { FilaCierre } from './cierres-fila';
import { SeccionPorAprobar } from './cierres-pendientes';

const t = textos.cierres;
const BARBERIA = 'barberia';
const TODOS = 'todos';

export function Cierres() {
  const { barberiaId } = useBarberiaActiva();
  const navegar = useNavigate();
  const barberia = useBarberiaGestion();
  const personal = usePersonal();
  const [pagina, setPagina] = useState(1);
  const [cargadas, setCargadas] = useState(1);
  const [filtro, setFiltro] = useState(BARBERIA);
  const zona = barberia.data?.zonaHoraria ?? null;
  const soloBarberia = filtro === BARBERIA;
  const base = zona
    ? {
        desde: hoyEnBarberia(zona),
        barberoId: soloBarberia || filtro === TODOS ? undefined : filtro,
        limite: soloBarberia ? LIMITE_BLOQUEOS_MAXIMO : LIMITE_BLOQUEOS,
      }
    : null;
  const numeros = soloBarberia ? Array.from({ length: cargadas }, (_, i) => i + 1) : [pagina];
  const consultas = useBloqueos(barberiaId, base, numeros);

  const barberos = (personal.data?.datos ?? []).flatMap((elemento) =>
    elemento.estado === 'ACTIVO' && elemento.barbero
      ? [{ id: elemento.barbero.id, nombre: elemento.barbero.nombreVisible }]
      : [],
  );
  const nombreDe = (id: string | null) => barberos.find((b) => b.id === id)?.nombre ?? null;

  const fallida = consultas.find((consulta) => consulta.isError);
  const error = barberia.isError ? barberia : (fallida ?? null);
  const cargando = barberia.isPending || consultas.some((consulta) => consulta.isPending);
  const paginas = consultas.flatMap((consulta) => (consulta.data ? [consulta.data] : []));
  const listo = paginas.length === consultas.length && paginas.length > 0;
  const todos = paginas.flatMap((p) => p.datos);
  // Barbería: se filtra en el cliente lo que devuelve GET (barberoId nulo).
  const datos = soloBarberia ? todos.filter((bloqueo) => bloqueo.barberoId === null) : todos;
  const ultima = paginas[paginas.length - 1];
  const hayMas =
    soloBarberia && ultima ? ultima.meta.pagina * ultima.meta.limite < ultima.meta.total : false;
  const totalPaginas =
    !soloBarberia && ultima
      ? Math.max(1, Math.ceil(ultima.meta.total / (ultima.meta.limite || 1)))
      : 1;
  const rutaNuevo =
    soloBarberia || filtro === TODOS
      ? '/horarios/cierres/nuevo'
      : `/horarios/cierres/nuevo?barbero=${filtro}`;

  return (
    <Pagina
      titulo={t.titulo}
      acciones={
        datos.length > 0 ? (
          <Button asChild>
            <Link to={rutaNuevo}>{t.agregar}</Link>
          </Button>
        ) : undefined
      }
    >
      {zona && barberiaId ? (
        <SeccionPorAprobar barberiaId={barberiaId} zona={zona} nombreDe={nombreDe} />
      ) : null}

      <div className="grid gap-1">
        <label
          htmlFor="filtro-cierres"
          className={cn(tipografia.textoChico, 'text-texto-secundario')}
        >
          {t.filtro}
        </label>
        <select
          id="filtro-cierres"
          value={filtro}
          onChange={(evento) => {
            setFiltro(evento.target.value);
            setPagina(1);
            setCargadas(1);
          }}
          className="cuerpo h-11 w-full max-w-xs rounded-chico border border-borde bg-superficie px-3 text-tinta outline-none focus-visible:border-primario focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <option value={BARBERIA}>{t.filtroBarberia}</option>
          <option value={TODOS}>{t.filtroTodos}</option>
          {barberos.map((opcion) => (
            <option key={opcion.id} value={opcion.id}>
              {opcion.nombre}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(error.error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => void error.refetch()}
        />
      ) : null}

      {!error && cargando ? (
        <div role="status" aria-label={t.cargando} className="grid gap-3">
          {Array.from({ length: 4 }, (_, indice) => (
            <Skeleton key={indice} className="h-14 w-full" />
          ))}
        </div>
      ) : null}

      {listo && zona && barberiaId ? (
        datos.length === 0 ? (
          <EstadoVacio
            icono={CalendarOff}
            texto={t.vacio}
            textoAccion={t.agregar}
            alAccion={() => void navegar(rutaNuevo)}
          />
        ) : (
          <ul aria-label={t.lista} className="divide-y divide-borde border-y border-borde">
            {datos.map((bloqueo) => (
              <FilaCierre
                key={bloqueo.id}
                bloqueo={bloqueo}
                barberiaId={barberiaId}
                zona={zona}
                nombreBarbero={nombreDe(bloqueo.barberoId)}
                alQuitar={() => {
                  if (datos.length === 1 && pagina > 1) setPagina(pagina - 1);
                }}
              />
            ))}
          </ul>
        )
      ) : null}

      {hayMas ? (
        <Button
          type="button"
          variant="outline"
          className="justify-self-center"
          disabled={consultas.some((consulta) => consulta.isFetching)}
          onClick={() => setCargadas((actual) => actual + 1)}
        >
          {t.cargarMas}
        </Button>
      ) : null}

      {totalPaginas > 1 ? (
        <div className="flex items-center justify-between gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t.anterior}
            disabled={pagina <= 1}
            onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
          >
            <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
          </Button>
          <span className={cn(tipografia.textoChico, 'cifra text-texto-secundario')}>
            {t.paginaDe(pagina, totalPaginas)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t.siguiente}
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina((actual) => Math.min(totalPaginas, actual + 1))}
          >
            <ChevronRight aria-hidden="true" strokeWidth={1.75} />
          </Button>
        </div>
      ) : null}
    </Pagina>
  );
}
