// /equipo (ADM-04, E4B.P T8.64, nodo 18:1273): equipo de la barberia activa con
// GET /barberias/:id/personal y perfil público (calificación y trabajos) desde GET /barberias/:id/barberos.
// Acciones visibles por fila, insignia Inactivo legible y aviso si un barbero no tiene servicios.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Star, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { useBarberosBarberia } from '@/api/citas-detalle';
import { ErrorApi, urlArchivo } from '@/api/cliente';
import type { BarberoBarberia, ElementoPersonal, Suscripcion } from '@/api/contrato';
import { editarPersonal, invalidarTrasCambioPersonal, usePersonal } from '@/api/personal';
import { useSuscripcion } from '@/api/suscripcion';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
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
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { useModoMenu } from '@/utilidades/usar-modo-menu';

const t = textos.personal;

export function CargaPersonal() {
  return (
    <div role="status" aria-label={t.cargando} className="grid gap-3">
      {Array.from({ length: 4 }, (_, indice) => (
        <Skeleton key={indice} className="h-14 w-full" />
      ))}
    </div>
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
    <EstadoError
      mensaje={`${t.errorCarga} ${mensajeDeError(error)}`}
      textoReintentar={t.reintentar}
      alReintentar={alReintentar}
    />
  );
}

const nombreDe = (elemento: ElementoPersonal) =>
  elemento.barbero?.nombreVisible ?? elemento.usuario.nombre;

function Avatar({ elemento }: { elemento: ElementoPersonal }) {
  const urlFoto = elemento.barbero?.urlFoto;
  return urlFoto ? (
    <img
      src={urlArchivo(urlFoto)}
      alt=""
      className="size-10 shrink-0 rounded-total border border-borde object-cover"
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        tipografia.cuerpoFuerte,
        'flex size-10 shrink-0 items-center justify-center rounded-total border border-borde bg-fondo text-texto-secundario',
      )}
    >
      {nombreDe(elemento).charAt(0).toUpperCase()}
    </span>
  );
}

function InsigniaEstado({ estado }: { estado: ElementoPersonal['estado'] }) {
  const variante = estado === 'ACTIVO' ? 'exito' : estado === 'INVITADO' ? 'aviso' : 'neutra';
  return <Badge variant={variante}>{t.estados[estado]}</Badge>;
}

const esBarberoConPerfil = (elemento: ElementoPersonal) =>
  elemento.barbero !== null && elemento.estado !== 'INVITADO';

const etiquetaRol = (elemento: ElementoPersonal) =>
  elemento.rol === 'PROPIETARIO' && elemento.barbero !== null
    ? t.propietarioAtiende
    : t.roles[elemento.rol];

// D-150: verificarCupoBarbero responde LIMITE_BARBEROS tanto con cupo lleno como con suscripción
// SUSPENDIDA. Diferencia ambos casos y enlaza a Suscripción.
export function AvisoErrorPersonal({
  error,
  estadoSuscripcion,
}: {
  error: unknown;
  estadoSuscripcion?: Suscripcion['estado'];
}) {
  if (error instanceof ErrorApi && error.codigo === 'LIMITE_BARBEROS') {
    const mensaje = estadoSuscripcion === 'SUSPENDIDA' ? t.suscripcionSuspendida : t.limitePlan;
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-chico border border-error/40 bg-error/10 px-4 py-3 text-error"
      >
        <p className={cn(tipografia.textoChico, 'font-medium')}>{mensaje}</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/suscripcion">{t.verSuscripcion}</Link>
        </Button>
      </div>
    );
  }
  return <AvisoError mensaje={mensajeDeError(error)} />;
}

function EnlacePersona({
  elemento,
  pagina,
  className,
}: {
  elemento: ElementoPersonal;
  pagina: number;
  className?: string;
}) {
  return (
    <Link
      to={`/equipo/${elemento.membresiaId}`}
      state={{ pagina }}
      className={cn(
        tipografia.cuerpoFuerte,
        'rounded-chico text-tinta outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      {nombreDe(elemento)}
    </Link>
  );
}

function CeldaPerfilBarbero({
  elemento,
  publico,
}: {
  elemento: ElementoPersonal;
  publico?: BarberoBarberia;
}) {
  if (!elemento.barbero) {
    return <span className="text-texto-secundario">{t.sinDato}</span>;
  }

  const sinServicios = elemento.barbero.servicios.length === 0;
  return (
    <div className="grid gap-0.5">
      {publico ? (
        <span
          className={cn(
            tipografia.textoChico,
            'inline-flex flex-wrap items-center gap-1.5 text-tinta',
          )}
        >
          {publico.totalResenas > 0 ? (
            <span className="inline-flex items-center gap-1 font-medium tabular-nums">
              <Star
                aria-hidden="true"
                className="size-3.5 fill-acento text-acento"
                strokeWidth={1.75}
              />
              {Number(publico.calificacionPromedio).toFixed(1)} ({publico.totalResenas})
            </span>
          ) : (
            <span className="text-texto-secundario">{t.sinResenas}</span>
          )}
          <span aria-hidden="true" className="text-texto-secundario">
            ·
          </span>
          <span className="text-texto-secundario tabular-nums">
            {t.trabajosCuenta(publico.totalTrabajos)}
          </span>
        </span>
      ) : !sinServicios ? (
        <span className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
          {t.serviciosCuenta(elemento.barbero.servicios.length)}
        </span>
      ) : null}
      {sinServicios ? (
        <span className={cn(tipografia.textoChico, 'font-medium text-aviso')}>
          {t.serviciosCuenta(0)}
        </span>
      ) : null}
    </div>
  );
}

function TablaPersonal({
  elementos,
  pagina,
  publicosPorId,
  membresiaPropiaId,
  activandoAtencion,
  alActivarAtencion,
}: {
  elementos: ElementoPersonal[];
  pagina: number;
  publicosPorId: Map<string, BarberoBarberia>;
  membresiaPropiaId: string | null;
  activandoAtencion: boolean;
  alActivarAtencion: (membresiaId: string) => void;
}) {
  return (
    <Card className="min-w-0">
      <CardContent className="min-w-0 px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">{t.colFoto}</TableHead>
              <TableHead>{t.colNombre}</TableHead>
              <TableHead>{t.colRol}</TableHead>
              <TableHead>{t.colEstado}</TableHead>
              <TableHead>{t.colServicios}</TableHead>
              <TableHead className="text-right">{t.colCitas}</TableHead>
              <TableHead className="text-right">{t.colAccion}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {elementos.map((elemento) => {
              const publico = elemento.barbero ? publicosPorId.get(elemento.barbero.id) : undefined;
              const puedeActivarAtencion =
                elemento.membresiaId === membresiaPropiaId &&
                elemento.rol === 'PROPIETARIO' &&
                elemento.estado === 'ACTIVO' &&
                elemento.barbero === null;
              return (
                <TableRow key={elemento.membresiaId}>
                  <TableCell>
                    <Avatar elemento={elemento} />
                  </TableCell>
                  <TableCell>
                    <EnlacePersona elemento={elemento} pagina={pagina} />
                    <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {elemento.usuario.correo}
                    </p>
                  </TableCell>
                  <TableCell>{etiquetaRol(elemento)}</TableCell>
                  <TableCell>
                    <InsigniaEstado estado={elemento.estado} />
                  </TableCell>
                  <TableCell>
                    <CeldaPerfilBarbero elemento={elemento} publico={publico} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {esBarberoConPerfil(elemento) ? elemento.citasFuturas : t.sinDato}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {puedeActivarAtencion ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-borde-secundario"
                          disabled={activandoAtencion}
                          aria-busy={activandoAtencion}
                          onClick={() => alActivarAtencion(elemento.membresiaId)}
                        >
                          {activandoAtencion ? t.activandoAtencion : t.yoTambienAtiendo}
                        </Button>
                      ) : null}
                      <Button asChild variant="outline" size="sm">
                        <Link
                          to={`/equipo/${elemento.membresiaId}`}
                          state={{ pagina }}
                          aria-label={t.gestionarDe(nombreDe(elemento))}
                        >
                          {t.verDetalle}
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function TarjetasPersonal({
  elementos,
  pagina,
  publicosPorId,
  membresiaPropiaId,
  activandoAtencion,
  alActivarAtencion,
}: {
  elementos: ElementoPersonal[];
  pagina: number;
  publicosPorId: Map<string, BarberoBarberia>;
  membresiaPropiaId: string | null;
  activandoAtencion: boolean;
  alActivarAtencion: (membresiaId: string) => void;
}) {
  return (
    <ul className="grid gap-3">
      {elementos.map((elemento) => {
        const publico = elemento.barbero ? publicosPorId.get(elemento.barbero.id) : undefined;
        const puedeActivarAtencion =
          elemento.membresiaId === membresiaPropiaId &&
          elemento.rol === 'PROPIETARIO' &&
          elemento.estado === 'ACTIVO' &&
          elemento.barbero === null;
        const detalles: string[] = [];
        if (publico && publico.totalResenas > 0) {
          detalles.push(
            `${Number(publico.calificacionPromedio).toFixed(1)} ★ (${publico.totalResenas})`,
          );
        } else if (elemento.barbero) {
          detalles.push(t.serviciosCuenta(elemento.barbero.servicios.length));
        }
        if (esBarberoConPerfil(elemento)) detalles.push(t.citasFuturas(elemento.citasFuturas));
        return (
          <li key={elemento.membresiaId}>
            <Card className="relative">
              <CardContent className="grid gap-3">
                <div className="flex items-center gap-3">
                  <Avatar elemento={elemento} />
                  <div className="grid min-w-0 flex-1 gap-1">
                    <EnlacePersona
                      elemento={elemento}
                      pagina={pagina}
                      className="after:absolute after:inset-0 after:content-['']"
                    />
                    <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {etiquetaRol(elemento)}
                      {detalles.length > 0 ? ` · ${detalles.join(' · ')}` : ''}
                    </p>
                  </div>
                  <InsigniaEstado estado={elemento.estado} />
                  <ChevronRight
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="size-5 shrink-0 text-texto-secundario"
                  />
                </div>
                {puedeActivarAtencion ? (
                  <div className="relative z-10">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-borde-secundario"
                      disabled={activandoAtencion}
                      aria-busy={activandoAtencion}
                      onClick={() => alActivarAtencion(elemento.membresiaId)}
                    >
                      {activandoAtencion ? t.activandoAtencion : t.yoTambienAtiendo}
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function Paginacion({
  pagina,
  totalPaginas,
  alCambiar,
}: {
  pagina: number;
  totalPaginas: number;
  alCambiar: (siguiente: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t.paginaAnterior}
        disabled={pagina <= 1}
        onClick={() => alCambiar(pagina - 1)}
      >
        <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
      </Button>
      <span className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
        {t.paginaResumen(pagina, totalPaginas)}
      </span>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t.paginaSiguiente}
        disabled={pagina >= totalPaginas}
        onClick={() => alCambiar(pagina + 1)}
      >
        <ChevronRight aria-hidden="true" strokeWidth={1.75} />
      </Button>
    </div>
  );
}

export function GestionPersonal() {
  const { barberiaId, membresia } = useBarberiaActiva();
  const { recargarPerfil } = useSesion();
  const clienteConsultas = useQueryClient();
  const [pagina, setPagina] = useState(1);
  const [errorAtencion, setErrorAtencion] = useState<unknown>(null);
  const consulta = usePersonal(pagina);
  const barberosPublicos = useBarberosBarberia(barberiaId);
  const suscripcion = useSuscripcion(barberiaId);
  const navegar = useNavigate();
  const modo = useModoMenu();
  const datos = consulta.data;
  const elementos = datos?.datos ?? [];
  const vacio = datos !== undefined && elementos.length === 0;
  const totalPaginas = datos ? Math.max(1, Math.ceil(datos.meta.total / datos.meta.limite)) : 1;
  // D-150: el propietario que atiende también cuenta como barbero activo.
  const sinBarberosActivos =
    datos !== undefined &&
    !vacio &&
    datos.meta.pagina === 1 &&
    !elementos.some((item) => item.estado === 'ACTIVO' && item.barbero !== null);

  const activarAtencion = useMutation({
    mutationFn: (membresiaId: string) =>
      editarPersonal(barberiaId!, membresiaId, { atiende: true }),
    onSuccess: async (_actualizado, membresiaId) => {
      setErrorAtencion(null);
      if (barberiaId) await invalidarTrasCambioPersonal(clienteConsultas, barberiaId);
      await recargarPerfil().catch(() => null);
      avisarExito(t.atencionActivada);
      void navegar(`/equipo/${membresiaId}`, { state: { pagina } });
    },
    onError: (error) => {
      setErrorAtencion(error);
      if (error instanceof ErrorApi && error.codigo === 'LIMITE_BARBEROS') {
        void suscripcion.refetch();
      }
    },
  });

  const publicosPorId = new Map<string, BarberoBarberia>(
    (barberosPublicos.data ?? []).map((barbero) => [barbero.id, barbero]),
  );

  return (
    <Pagina
      titulo={t.titulo}
      ancho="ancho"
      acciones={
        !vacio ? (
          <Button asChild>
            <Link to="/equipo/invitar">
              <UserPlus aria-hidden="true" strokeWidth={1.75} />
              {t.invitarCorto}
            </Link>
          </Button>
        ) : null
      }
    >
      {consulta.isPending ? <CargaPersonal /> : null}
      {consulta.isError ? (
        <ErrorPersonal error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {vacio ? (
        <EstadoVacio
          icono={Users}
          texto={t.vacio}
          textoAccion={t.invitar}
          alAccion={() => void navegar('/equipo/invitar')}
        />
      ) : null}
      {errorAtencion ? (
        <AvisoErrorPersonal error={errorAtencion} estadoSuscripcion={suscripcion.data?.estado} />
      ) : null}
      {sinBarberosActivos ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinBarberosActivos}</p>
      ) : null}
      {datos && !vacio ? (
        modo === 'movil' ? (
          <TarjetasPersonal
            elementos={elementos}
            pagina={datos.meta.pagina}
            publicosPorId={publicosPorId}
            membresiaPropiaId={membresia?.id ?? null}
            activandoAtencion={activarAtencion.isPending}
            alActivarAtencion={(id) => {
              setErrorAtencion(null);
              activarAtencion.mutate(id);
            }}
          />
        ) : (
          <TablaPersonal
            elementos={elementos}
            pagina={datos.meta.pagina}
            publicosPorId={publicosPorId}
            membresiaPropiaId={membresia?.id ?? null}
            activandoAtencion={activarAtencion.isPending}
            alActivarAtencion={(id) => {
              setErrorAtencion(null);
              activarAtencion.mutate(id);
            }}
          />
        )
      ) : null}
      {totalPaginas > 1 ? (
        <Paginacion pagina={pagina} totalPaginas={totalPaginas} alCambiar={setPagina} />
      ) : null}
    </Pagina>
  );
}
