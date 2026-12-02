// /gestion/personal (ADM-04, nodo 18:1273): personal de la barberia activa con GET
// /barberias/:id/personal, agrupado por estado (activos, invitados e inactivos). Cada fila abre su
// detalle; el boton principal abre Invitar barbero.
import { ChevronRight, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';

import type { ElementoPersonal } from '@/api/contrato';
import { usePersonal } from '@/api/personal';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { Button } from '@/componentes/ui/button';
import { EncabezadoServicios } from '@/pantallas/gestion-servicios';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.personal;

export function CargaPersonal() {
  return (
    <p className={cn(tipografia.cuerpo, 'text-texto-secundario')} role="status">
      {t.cargando}
    </p>
  );
}

export function ErrorPersonal({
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

function FilaPersonal({ elemento, pagina }: { elemento: ElementoPersonal; pagina: number }) {
  const nombrePrincipal = elemento.barbero?.nombreVisible ?? elemento.usuario.nombre;
  const mostrarNombreUsuario =
    elemento.barbero !== null && elemento.barbero.nombreVisible !== elemento.usuario.nombre;
  const detalles: string[] = [elemento.usuario.correo];
  if (elemento.barbero) {
    detalles.push(t.serviciosCuenta(elemento.barbero.servicios.length));
  }
  if (elemento.rol === 'BARBERO' && elemento.estado !== 'INVITADO') {
    detalles.push(t.citasFuturas(elemento.citasFuturas));
  }

  return (
    <li>
      <Link
        to={`/gestion/personal/${elemento.membresiaId}`}
        state={{ pagina }}
        className="flex items-center justify-between gap-4 px-1 py-4 transition-colors hover:bg-superficie"
      >
        <span className="grid gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{nombrePrincipal}</span>
            <span
              className={cn(
                tipografia.etiqueta,
                'rounded-total border border-borde px-2 py-0.5 text-texto-secundario',
              )}
            >
              {t.roles[elemento.rol]}
            </span>
            {elemento.estado !== 'ACTIVO' ? (
              <span
                className={cn(
                  tipografia.etiqueta,
                  'rounded-total border px-2 py-0.5',
                  elemento.estado === 'INVITADO'
                    ? 'border-aviso text-aviso'
                    : 'border-borde text-texto-secundario',
                )}
              >
                {t.estados[elemento.estado]}
              </span>
            ) : null}
          </span>
          {mostrarNombreUsuario ? (
            <span className={cn(tipografia.textoChico, 'text-tinta')}>
              {elemento.usuario.nombre}
            </span>
          ) : null}
          <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {detalles.join(' · ')}
          </span>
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

function GrupoPersonal({
  titulo,
  elementos,
  pagina,
}: {
  titulo: string;
  elementos: ElementoPersonal[];
  pagina: number;
}) {
  if (elementos.length === 0) return null;
  return (
    <section aria-label={titulo} className="grid gap-2">
      <h2 className={cn(tipografia.etiqueta, 'text-texto-secundario')}>{titulo}</h2>
      <ul className="divide-y divide-borde border-y border-borde">
        {elementos.map((elemento) => (
          <FilaPersonal key={elemento.membresiaId} elemento={elemento} pagina={pagina} />
        ))}
      </ul>
    </section>
  );
}

function ListaPersonal({
  elementos,
  pagina,
  total,
  limite,
  alCambiarPagina,
}: {
  elementos: ElementoPersonal[];
  pagina: number;
  total: number;
  limite: number;
  alCambiarPagina: (siguiente: number) => void;
}) {
  if (elementos.length === 0) {
    return <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{t.vacio}</p>;
  }
  const activos = elementos.filter((item) => item.estado === 'ACTIVO');
  const invitados = elementos.filter((item) => item.estado === 'INVITADO');
  const inactivos = elementos.filter((item) => item.estado === 'INACTIVO');
  const hayBarberoActivo = activos.some((item) => item.rol === 'BARBERO');
  const totalPaginas = Math.max(1, Math.ceil(total / limite));

  return (
    <div className="grid gap-6">
      {pagina === 1 && !hayBarberoActivo ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinBarberosActivos}</p>
      ) : null}
      <GrupoPersonal titulo={t.activos} elementos={activos} pagina={pagina} />
      <GrupoPersonal titulo={t.invitados} elementos={invitados} pagina={pagina} />
      <GrupoPersonal titulo={t.inactivos} elementos={inactivos} pagina={pagina} />
      {totalPaginas > 1 ? (
        <div className="flex items-center justify-between gap-4 border-t border-borde pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={pagina <= 1}
            onClick={() => alCambiarPagina(pagina - 1)}
          >
            {t.paginaAnterior}
          </Button>
          <span className={cn(tipografia.textoChico, 'cifra text-texto-secundario')}>
            {t.paginaResumen(pagina, totalPaginas)}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={pagina >= totalPaginas}
            onClick={() => alCambiarPagina(pagina + 1)}
          >
            {t.paginaSiguiente}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// Invitar barbero vuelve aqui con el correo enviado en el estado de la navegacion.
function correoInvitado(estado: unknown): string | null {
  const invitado = (estado as { invitado?: unknown } | null)?.invitado;
  return typeof invitado === 'string' ? invitado : null;
}

export function GestionPersonal() {
  const [pagina, setPagina] = useState(1);
  const consulta = usePersonal(pagina);
  const invitado = correoInvitado(useLocation().state);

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
          <Link to="/gestion/personal/invitar">
            <UserPlus aria-hidden="true" strokeWidth={1.75} />
            {t.invitar}
          </Link>
        </Button>
      </div>
      {invitado ? <AvisoExito mensaje={t.invitado(invitado)} /> : null}
      {consulta.isPending ? <CargaPersonal /> : null}
      {consulta.isError ? (
        <ErrorPersonal error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {consulta.data ? (
        <ListaPersonal
          elementos={consulta.data.datos}
          pagina={consulta.data.meta.pagina}
          total={consulta.data.meta.total}
          limite={consulta.data.meta.limite}
          alCambiarPagina={setPagina}
        />
      ) : null}
    </div>
  );
}
