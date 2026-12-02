// /gestion/servicios (ADM-02, ADM-14, nodo 17:1367): servicios activos e inactivos de la barberia
// activa con GET /barberias/:id/servicios?incluirInactivos=true (Hueco 3), con sus estilos de corte
// por nombre (D-49). Cada fila abre Editar servicio; nunca se eliminan (RN-21).
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { ESTILOS_CORTE, type ServicioGestion } from '@/api/contrato';
import { useServiciosGestion } from '@/api/servicios';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.servicios;

export function EncabezadoServicios({
  volverA,
  textoVolver,
  titulo,
  subtitulo,
}: {
  volverA: string;
  textoVolver: string;
  titulo: string;
  subtitulo: string;
}) {
  return (
    <div>
      <Link
        to={volverA}
        className={cn(
          tipografia.textoChico,
          'inline-flex items-center gap-1 font-semibold text-texto-primario hover:underline',
        )}
      >
        <ChevronLeft aria-hidden="true" strokeWidth={1.75} className="size-4" />
        {textoVolver}
      </Link>
      <h1 className={cn(tipografia.tituloGrande, 'mt-3 text-tinta')}>{titulo}</h1>
      <p className={cn(tipografia.cuerpo, 'mt-1 text-texto-secundario')}>{subtitulo}</p>
    </div>
  );
}

export function CargaServicios() {
  return (
    <p className={cn(tipografia.cuerpo, 'text-texto-secundario')} role="status">
      {t.cargando}
    </p>
  );
}

export function ErrorServicios({
  error,
  alReintentar,
}: {
  error: unknown;
  alReintentar: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-4">
      <AvisoError mensaje={`${t.errorCarga} ${mensajeDeError(error)}`} />
      <Button type="button" variant="outline" onClick={alReintentar}>
        {t.reintentar}
      </Button>
    </div>
  );
}

const NOMBRES_ESTILO = new Map<string, string>(
  ESTILOS_CORTE.map((estilo) => [estilo.codigo, estilo.nombre]),
);

function FilaServicio({ servicio }: { servicio: ServicioGestion }) {
  const detalle = t.precioDuracion(t.precio(servicio.precio), t.duracion(servicio.duracionMinutos));
  return (
    <li>
      <Link
        to={`/gestion/servicios/${servicio.id}`}
        className="flex items-center justify-between gap-4 px-1 py-4 transition-colors hover:bg-superficie"
      >
        <span className="grid gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{servicio.nombre}</span>
            {servicio.activo ? null : (
              <span
                className={cn(
                  tipografia.etiqueta,
                  'rounded-total border border-borde px-2 py-0.5 text-texto-secundario',
                )}
              >
                {t.inactivo}
              </span>
            )}
          </span>
          <span className={cn(tipografia.textoChico, 'cifra text-tinta')}>{detalle}</span>
          {servicio.etiquetasEstilo.length > 0 ? (
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {servicio.etiquetasEstilo
                .map((codigo) => NOMBRES_ESTILO.get(codigo) ?? codigo)
                .join(' · ')}
            </span>
          ) : null}
        </span>
        <ChevronRight
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-5 shrink-0 text-texto-secundario"
        />
      </Link>
    </li>
  );
}

function Grupo({ titulo, servicios }: { titulo: string; servicios: ServicioGestion[] }) {
  if (servicios.length === 0) return null;
  return (
    <section aria-label={titulo} className="grid gap-2">
      <h2 className={cn(tipografia.etiqueta, 'text-texto-secundario')}>{titulo}</h2>
      <ul className="divide-y divide-borde border-y border-borde">
        {servicios.map((servicio) => (
          <FilaServicio key={servicio.id} servicio={servicio} />
        ))}
      </ul>
    </section>
  );
}

function ListaServicios({ servicios }: { servicios: ServicioGestion[] }) {
  if (servicios.length === 0) {
    return <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{t.vacio}</p>;
  }
  const activos = servicios.filter((servicio) => servicio.activo);
  const inactivos = servicios.filter((servicio) => !servicio.activo);
  return (
    <div className="grid gap-6">
      {activos.length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinActivos}</p>
      ) : null}
      <Grupo titulo={t.activos} servicios={activos} />
      <Grupo titulo={t.inactivos} servicios={inactivos} />
    </div>
  );
}

// Agregar servicio vuelve aqui con el nombre del creado en el estado de la navegacion.
function nombreCreado(estado: unknown): string | null {
  const creado = (estado as { creado?: unknown } | null)?.creado;
  return typeof creado === 'string' ? creado : null;
}

export function GestionServicios() {
  const consulta = useServiciosGestion();
  const creado = nombreCreado(useLocation().state);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <EncabezadoServicios
          volverA="/gestion"
          textoVolver={textos.gestion.volver}
          titulo={t.titulo}
          subtitulo={t.subtitulo}
        />
        <Button asChild>
          <Link to="/gestion/servicios/nuevo">
            <Plus aria-hidden="true" strokeWidth={1.75} />
            {t.agregar}
          </Link>
        </Button>
      </div>
      {creado ? <AvisoExito mensaje={t.creado(creado)} /> : null}
      {consulta.isPending ? <CargaServicios /> : null}
      {consulta.isError ? (
        <ErrorServicios error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {consulta.data ? <ListaServicios servicios={consulta.data} /> : null}
    </div>
  );
}
