// /servicios (ADM-02, ADM-14, E4B.P T8.64, nodo 17:1367): servicios activos e inactivos de la
// barberia activa con GET /barberias/:id/servicios?incluirInactivos=true. Toda la fila abre la
// edicion (sin botones "Editar" repetidos), precio del mismo tamaño que el nombre, y solo se marca
// insignia para los inactivos (y sin anticipo). Nunca se eliminan (RN-21).
import { ChevronRight, Plus, Scissors } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { ESTILOS_CORTE, type ServicioGestion } from '@/api/contrato';
import { useServiciosGestion } from '@/api/servicios';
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

const t = textos.servicios;

const NOMBRES_ESTILO = new Map<string, string>(
  ESTILOS_CORTE.map((estilo) => [estilo.codigo, estilo.nombre]),
);

// D-131: un servicio puede marcar decenas; la lista muestra los primeros.
const ESTILOS_A_LA_VISTA = 3;

function estilosDe(servicio: ServicioGestion) {
  const nombres = servicio.etiquetasEstilo.map((codigo) => NOMBRES_ESTILO.get(codigo) ?? codigo);
  if (nombres.length === 0) return t.sinEstilos;
  const vistos = nombres.slice(0, ESTILOS_A_LA_VISTA).join(' · ');
  const resto = nombres.length - ESTILOS_A_LA_VISTA;
  return resto > 0 ? `${vistos} ${t.masEstilos(resto)}` : vistos;
}

function InsigniasServicio({ activo, sinAnticipo }: { activo: boolean; sinAnticipo: boolean }) {
  if (activo && !sinAnticipo) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {!activo ? <Badge variant="neutra">{t.inactivo}</Badge> : null}
      {sinAnticipo ? <Badge variant="neutra">{t.sinAnticipo}</Badge> : null}
    </span>
  );
}

function TablaServicios({ servicios }: { servicios: ServicioGestion[] }) {
  const navegar = useNavigate();
  return (
    <Card>
      <CardContent className="px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t.colNombre}</TableHead>
              <TableHead>{t.colPrecio}</TableHead>
              <TableHead>{t.colDuracion}</TableHead>
              <TableHead>{t.colEstilos}</TableHead>
              <TableHead className="w-10">
                <span className="sr-only">{t.colAccion}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {servicios.map((servicio) => (
              <TableRow
                key={servicio.id}
                onClick={() => void navegar(`/servicios/${servicio.id}`)}
                className="cursor-pointer transition-colors hover:bg-fondo"
              >
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/servicios/${servicio.id}`}
                      aria-label={t.editarServicio(servicio.nombre)}
                      onClick={(evento) => evento.stopPropagation()}
                      className={cn(
                        tipografia.cuerpoFuerte,
                        'rounded-chico text-tinta outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50',
                      )}
                    >
                      {servicio.nombre}
                    </Link>
                    <InsigniasServicio
                      activo={servicio.activo}
                      sinAnticipo={servicio.sinAnticipo}
                    />
                  </div>
                </TableCell>
                <TableCell className={cn(tipografia.cuerpoFuerte, 'text-tinta tabular-nums')}>
                  {t.precio(servicio.precio)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {t.duracion(servicio.duracionMinutos)}
                </TableCell>
                <TableCell className="text-texto-secundario">{estilosDe(servicio)}</TableCell>
                <TableCell className="text-right">
                  <ChevronRight
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="ml-auto size-4 text-texto-secundario"
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function TarjetasServicios({ servicios }: { servicios: ServicioGestion[] }) {
  return (
    <ul className="grid gap-3">
      {servicios.map((servicio) => (
        <li key={servicio.id}>
          <Card className="relative transition-colors hover:bg-fondo">
            <CardContent className="flex items-center gap-3">
              <div className="grid min-w-0 flex-1 gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`/servicios/${servicio.id}`}
                    aria-label={t.editarServicio(servicio.nombre)}
                    className={cn(
                      tipografia.cuerpoFuerte,
                      "rounded-chico text-tinta outline-none after:absolute after:inset-0 after:content-[''] focus-visible:ring-3 focus-visible:ring-ring/50",
                    )}
                  >
                    {servicio.nombre}
                  </Link>
                  <InsigniasServicio activo={servicio.activo} sinAnticipo={servicio.sinAnticipo} />
                </div>
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta tabular-nums')}>
                  {t.precioDuracion(
                    t.precio(servicio.precio),
                    t.duracion(servicio.duracionMinutos),
                  )}
                </p>
                {servicio.etiquetasEstilo.length > 0 ? (
                  <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {estilosDe(servicio)}
                  </p>
                ) : null}
              </div>
              <ChevronRight
                aria-hidden="true"
                strokeWidth={1.75}
                className="size-5 shrink-0 text-texto-secundario"
              />
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}

function CargaTabla() {
  return (
    <div role="status" aria-label={t.cargando} className="grid gap-3">
      {Array.from({ length: 4 }, (_, indice) => (
        <Skeleton key={indice} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function GestionServicios() {
  const consulta = useServiciosGestion();
  const navegar = useNavigate();
  const modo = useModoMenu();
  const servicios = consulta.data;
  const vacio = servicios?.length === 0;
  const sinActivos = servicios !== undefined && !vacio && !servicios.some((s) => s.activo);

  return (
    <Pagina
      titulo={t.titulo}
      ancho="ancho"
      acciones={
        servicios && !vacio ? (
          <Button asChild>
            <Link to="/servicios/nuevo">
              <Plus aria-hidden="true" strokeWidth={1.75} />
              {t.agregar}
            </Link>
          </Button>
        ) : null
      }
    >
      {consulta.isPending ? <CargaTabla /> : null}
      {consulta.isError ? (
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(consulta.error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      ) : null}
      {vacio ? (
        <EstadoVacio
          icono={Scissors}
          texto={t.vacio}
          textoAccion={t.agregar}
          alAccion={() => void navegar('/servicios/nuevo')}
        />
      ) : null}
      {sinActivos ? <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinActivos}</p> : null}
      {servicios && !vacio ? (
        modo === 'movil' ? (
          <TarjetasServicios servicios={servicios} />
        ) : (
          <TablaServicios servicios={servicios} />
        )
      ) : null}
    </Pagina>
  );
}
