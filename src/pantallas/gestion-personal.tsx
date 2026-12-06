// /equipo (ADM-04, nodo 18:1273): equipo de la barberia activa con GET /barberias/:id/personal.
// Tabla en escritorio y tarjetas en movil; cada persona abre su detalle y "Invitar" va en la
// cabecera (panel-2.md, Principios de UI 2 y 5).
import { ChevronLeft, ChevronRight, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { urlArchivo } from '@/api/cliente';
import type { ElementoPersonal } from '@/api/contrato';
import { usePersonal } from '@/api/personal';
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

const esBarberoActivo = (elemento: ElementoPersonal) =>
  elemento.rol === 'BARBERO' && elemento.estado !== 'INVITADO';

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
        'rounded-chico text-tinta outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50',
        className,
      )}
    >
      {nombreDe(elemento)}
    </Link>
  );
}

function TablaPersonal({ elementos, pagina }: { elementos: ElementoPersonal[]; pagina: number }) {
  return (
    <Card>
      <CardContent className="px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">{t.colFoto}</TableHead>
              <TableHead>{t.colNombre}</TableHead>
              <TableHead>{t.colRol}</TableHead>
              <TableHead>{t.colEstado}</TableHead>
              <TableHead>{t.colServicios}</TableHead>
              <TableHead className="text-right">{t.colCitas}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {elementos.map((elemento) => (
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
                <TableCell>{t.roles[elemento.rol]}</TableCell>
                <TableCell>
                  <InsigniaEstado estado={elemento.estado} />
                </TableCell>
                <TableCell className="cifra">
                  {elemento.barbero ? elemento.barbero.servicios.length : t.sinDato}
                </TableCell>
                <TableCell className="cifra text-right">
                  {esBarberoActivo(elemento) ? elemento.citasFuturas : t.sinDato}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function TarjetasPersonal({
  elementos,
  pagina,
}: {
  elementos: ElementoPersonal[];
  pagina: number;
}) {
  return (
    <ul className="grid gap-3">
      {elementos.map((elemento) => {
        const detalles: string[] = [];
        if (elemento.barbero) detalles.push(t.serviciosCuenta(elemento.barbero.servicios.length));
        if (esBarberoActivo(elemento)) detalles.push(t.citasFuturas(elemento.citasFuturas));
        return (
          <li key={elemento.membresiaId}>
            <Card className="relative">
              <CardContent className="flex items-center gap-3">
                <Avatar elemento={elemento} />
                <div className="grid min-w-0 flex-1 gap-1">
                  <EnlacePersona
                    elemento={elemento}
                    pagina={pagina}
                    className="after:absolute after:inset-0 after:content-['']"
                  />
                  <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {t.roles[elemento.rol]}
                    {detalles.length > 0 ? ` · ${detalles.join(' · ')}` : ''}
                  </p>
                </div>
                <InsigniaEstado estado={elemento.estado} />
                <ChevronRight
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="size-5 shrink-0 text-texto-secundario"
                />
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
      <span className={cn(tipografia.textoChico, 'cifra text-texto-secundario')}>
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
  const [pagina, setPagina] = useState(1);
  const consulta = usePersonal(pagina);
  const navegar = useNavigate();
  const modo = useModoMenu();
  const datos = consulta.data;
  const elementos = datos?.datos ?? [];
  const vacio = datos !== undefined && elementos.length === 0;
  const totalPaginas = datos ? Math.max(1, Math.ceil(datos.meta.total / datos.meta.limite)) : 1;
  const sinBarberosActivos =
    datos !== undefined &&
    !vacio &&
    datos.meta.pagina === 1 &&
    !elementos.some((item) => item.rol === 'BARBERO' && item.estado === 'ACTIVO');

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
      {sinBarberosActivos ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinBarberosActivos}</p>
      ) : null}
      {datos && !vacio ? (
        modo === 'movil' ? (
          <TarjetasPersonal elementos={elementos} pagina={datos.meta.pagina} />
        ) : (
          <TablaPersonal elementos={elementos} pagina={datos.meta.pagina} />
        )
      ) : null}
      {totalPaginas > 1 ? (
        <Paginacion pagina={pagina} totalPaginas={totalPaginas} alCambiar={setPagina} />
      ) : null}
    </Pagina>
  );
}
