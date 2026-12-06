// /servicios (ADM-02, ADM-14, nodo 17:1367): servicios activos e inactivos de la barberia
// activa con GET /barberias/:id/servicios?incluirInactivos=true (Hueco 3), con sus estilos de corte
// por nombre (D-49). Tabla en escritorio y tarjetas en movil; cada fila abre Editar servicio; nunca se
// eliminan (RN-21).
import { Pencil, Plus, Scissors } from 'lucide-react';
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

const estilosDe = (servicio: ServicioGestion) =>
  servicio.etiquetasEstilo.map((codigo) => NOMBRES_ESTILO.get(codigo) ?? codigo).join(' · ') ||
  t.sinEstilos;

function InsigniasServicio({ activo, sinAnticipo }: { activo: boolean; sinAnticipo: boolean }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant={activo ? 'exito' : 'neutra'}>{activo ? t.activo : t.inactivo}</Badge>
      {sinAnticipo ? <Badge variant="neutra">{t.sinAnticipo}</Badge> : null}
    </span>
  );
}

function AccionEditar({ servicio }: { servicio: ServicioGestion }) {
  return (
    <Button asChild variant="outline">
      <Link to={`/servicios/${servicio.id}`} aria-label={t.editarServicio(servicio.nombre)}>
        <Pencil aria-hidden="true" strokeWidth={1.75} />
        {t.editar}
      </Link>
    </Button>
  );
}

function TablaServicios({ servicios }: { servicios: ServicioGestion[] }) {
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
              <TableHead>{t.colEstado}</TableHead>
              <TableHead className="text-right">{t.colAccion}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {servicios.map((servicio) => (
              <TableRow key={servicio.id}>
                <TableCell className="font-semibold text-tinta">{servicio.nombre}</TableCell>
                <TableCell className="cifra">{t.precio(servicio.precio)}</TableCell>
                <TableCell>{t.duracion(servicio.duracionMinutos)}</TableCell>
                <TableCell className="text-texto-secundario">{estilosDe(servicio)}</TableCell>
                <TableCell>
                  <InsigniasServicio activo={servicio.activo} sinAnticipo={servicio.sinAnticipo} />
                </TableCell>
                <TableCell className="text-right">
                  <AccionEditar servicio={servicio} />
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
          <Card>
            <CardContent className="grid gap-3">
              <div className="flex items-start justify-between gap-3">
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{servicio.nombre}</p>
                <InsigniasServicio activo={servicio.activo} sinAnticipo={servicio.sinAnticipo} />
              </div>
              <p className={cn(tipografia.textoChico, 'cifra text-tinta')}>
                {t.precioDuracion(t.precio(servicio.precio), t.duracion(servicio.duracionMinutos))}
              </p>
              {servicio.etiquetasEstilo.length > 0 ? (
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {estilosDe(servicio)}
                </p>
              ) : null}
              <div>
                <AccionEditar servicio={servicio} />
              </div>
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
