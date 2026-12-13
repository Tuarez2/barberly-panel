// /resenas (E4B.F, T8.17, E4B.P T8.63/T8.65, D-57, RN-RES-C): vista de reseñas de la barberia en
// solo lectura con distribución 1–5 estrellas, promedio por barbero, filtros en servidor y reporte
// dentro de un menú "⋯".
import { ChevronLeft, ChevronRight, Flag, MoreHorizontal, Star } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import {
  type DistribucionResenas,
  esquemaReportarResena,
  MAXIMO_MOTIVO_REPORTE_RESENA,
  type PromedioBarberoResenas,
  type Resena,
} from '@/api/contrato';
import { useReportarResena, useResenasBarberia } from '@/api/resenas';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { AyudaInfo } from '@/componentes/ayuda-info';
import { Chip } from '@/componentes/chip';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog';
import { Label } from '@/componentes/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { Skeleton } from '@/componentes/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/componentes/ui/table';
import { Textarea } from '@/componentes/ui/textarea';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { useModoMenu } from '@/utilidades/usar-modo-menu';

const t = textos.gestionResenas;
const NIVELES_ESTRELLAS = [5, 4, 3, 2, 1] as const;

function formatearFecha(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return iso;
  return new Intl.DateTimeFormat('es-EC', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(fecha);
}

function Estrellas({ valor }: { valor: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${valor} de 5 estrellas`}>
      <Star aria-hidden="true" className="size-4 fill-acento text-acento" strokeWidth={1.75} />
      <span className={cn(tipografia.textoChico, 'font-semibold text-tinta tabular-nums')}>
        {valor}
      </span>
    </span>
  );
}

function MenuAccionesResena({
  resena,
  yaReportada,
  alReportar,
}: {
  resena: Resena;
  yaReportada: boolean;
  alReportar: (resena: Resena, disparador: HTMLElement | null) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const disparadorRef = useRef<HTMLButtonElement | null>(null);

  if (yaReportada) {
    return (
      <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.yaReportada}</span>
    );
  }

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          ref={disparadorRef}
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t.accionesDe(resena.autor)}
        >
          <MoreHorizontal aria-hidden="true" strokeWidth={1.75} className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-44 p-1">
        <button
          type="button"
          aria-label={t.reportarDe(resena.autor)}
          className={cn(
            tipografia.textoChico,
            'flex min-h-10 w-full cursor-pointer items-center gap-2 rounded-boton px-3 text-left font-medium text-tinta outline-none hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50',
          )}
          onClick={() => {
            setAbierto(false);
            alReportar(resena, disparadorRef.current);
          }}
        >
          <Flag aria-hidden="true" strokeWidth={1.75} className="size-4 text-texto-secundario" />
          {t.reportar}
        </button>
      </PopoverContent>
    </Popover>
  );
}

function BarrasDistribucion({
  distribucion,
  totalResenas,
  seleccionada,
  alSeleccionar,
}: {
  distribucion: DistribucionResenas;
  totalResenas: number;
  seleccionada: number | undefined;
  alSeleccionar: (nivel: number) => void;
}) {
  return (
    <ul className="grid gap-1.5" aria-label={t.distribucionTitulo}>
      {NIVELES_ESTRELLAS.map((nivel) => {
        const clave = String(nivel) as keyof DistribucionResenas;
        const cantidad = distribucion[clave] ?? 0;
        const porcentaje = totalResenas > 0 ? Math.round((cantidad / totalResenas) * 100) : 0;
        const activa = seleccionada === nivel;
        return (
          <li key={nivel}>
            <button
              type="button"
              aria-pressed={activa}
              onClick={() => alSeleccionar(nivel)}
              className={cn(
                'flex w-full cursor-pointer items-center gap-2.5 rounded-chico px-2 py-1 text-left transition-colors outline-none hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50',
                activa && 'bg-fondo ring-1 ring-tinta',
              )}
            >
              <span
                className={cn(
                  tipografia.textoChico,
                  'w-8 shrink-0 font-medium text-tinta tabular-nums',
                )}
              >
                {t.estrellasCorto(nivel)}
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-total bg-borde/60">
                <span
                  className="block h-full rounded-total bg-acento transition-all"
                  style={{ width: `${porcentaje}%` }}
                />
              </span>
              <span
                className={cn(
                  tipografia.textoChico,
                  'w-8 shrink-0 text-right text-texto-secundario tabular-nums',
                )}
              >
                {cantidad}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function ResumenBarberos({
  porBarbero,
  barberoId,
  alSeleccionar,
}: {
  porBarbero: PromedioBarberoResenas[];
  barberoId: string | undefined;
  alSeleccionar: (id: string | undefined) => void;
}) {
  if (porBarbero.length === 0) return null;
  return (
    <div className="grid gap-2 border-t border-borde pt-4">
      <p className={cn(tipografia.etiqueta, 'text-texto-secundario')}>{t.porBarberoTitulo}</p>
      <div role="group" aria-label={t.filtroBarbero} className="flex flex-wrap gap-2">
        <Chip
          etiqueta={t.todosBarberos}
          seleccionado={barberoId === undefined}
          alPresionar={() => alSeleccionar(undefined)}
        />
        {porBarbero.map((item) => (
          <Chip
            key={item.barberoId}
            etiqueta={`${item.nombreVisible} · ${Number(item.promedio).toFixed(1)} ★ (${item.total})`}
            seleccionado={barberoId === item.barberoId}
            alPresionar={() =>
              alSeleccionar(barberoId === item.barberoId ? undefined : item.barberoId)
            }
          />
        ))}
      </div>
    </div>
  );
}

export function GestionResenas() {
  const { barberiaId } = useBarberiaActiva();
  const [pagina, setPagina] = useState(1);
  const [barberoId, setBarberoId] = useState<string | undefined>(undefined);
  const [calificacion, setCalificacion] = useState<number | undefined>(undefined);
  const [resenaEnReporte, setResenaEnReporte] = useState<Resena | null>(null);
  const [motivo, setMotivo] = useState('');
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const modo = useModoMenu();
  const [reportadas, setReportadas] = useState<Record<string, true>>({});

  const filtros = { barberoId, calificacion };
  const consulta = useResenasBarberia(barberiaId, pagina, filtros);
  const reporte = useReportarResena(barberiaId ?? '');

  // Devuelve el foco al disparador "⋯" de la fila al cerrar el diálogo.
  const origen = useRef<HTMLElement | null>(null);

  const abrirDialogo = (resena: Resena, disparador: HTMLElement | null) => {
    origen.current = disparador ?? (document.activeElement as HTMLElement | null);
    setResenaEnReporte(resena);
    setMotivo('');
    setErrorMotivo(null);
    setErrorDialogo(null);
  };

  const cerrarDialogo = () => {
    if (reporte.isPending) return;
    setResenaEnReporte(null);
    setMotivo('');
    setErrorMotivo(null);
    setErrorDialogo(null);
  };

  const enviarReporte = (evento: FormEvent) => {
    evento.preventDefault();
    if (!resenaEnReporte || !barberiaId) return;
    setErrorMotivo(null);
    setErrorDialogo(null);
    const validacion = esquemaReportarResena.safeParse({ motivo });
    if (!validacion.success) {
      setErrorMotivo(validacion.error.issues[0]?.message ?? t.motivoAyuda);
      return;
    }

    reporte.mutate(
      { resenaId: resenaEnReporte.id, motivo: validacion.data.motivo },
      {
        onSuccess: () => {
          setReportadas((prev) => ({ ...prev, [resenaEnReporte.id]: true }));
          avisarExito(t.reportadaOk);
          setResenaEnReporte(null);
          setMotivo('');
        },
        onError: (error) => {
          if (error instanceof ErrorApi && error.codigo === 'RESENA_YA_REPORTADA') {
            setReportadas((prev) => ({ ...prev, [resenaEnReporte.id]: true }));
            avisarExito(t.yaReportada);
            setResenaEnReporte(null);
            setMotivo('');
            return;
          }
          const porCampo = erroresPorCampo(error);
          if (porCampo.motivo) {
            setErrorMotivo(porCampo.motivo);
            return;
          }
          setErrorDialogo(mensajeDeError(error));
        },
      },
    );
  };

  const meta = consulta.data?.meta;
  const resenas = consulta.data?.datos ?? [];
  const totalPaginas = meta ? Math.max(1, Math.ceil(meta.total / meta.limite)) : 1;
  const hayFiltros = barberoId !== undefined || calificacion !== undefined;
  const vacioSinFiltros = consulta.data !== undefined && resenas.length === 0 && !hayFiltros;
  const vacioConFiltros = consulta.data !== undefined && resenas.length === 0 && hayFiltros;

  const elegirCalificacion = (nivel: number | undefined) => {
    setCalificacion((actual) => (actual === nivel ? undefined : nivel));
    setPagina(1);
  };

  const elegirBarbero = (id: string | undefined) => {
    setBarberoId(id);
    setPagina(1);
  };

  const limpiarFiltros = () => {
    setBarberoId(undefined);
    setCalificacion(undefined);
    setPagina(1);
  };

  const accion = (resena: Resena) => (
    <MenuAccionesResena
      resena={resena}
      yaReportada={Boolean(reportadas[resena.id])}
      alReportar={abrirDialogo}
    />
  );

  return (
    <Pagina titulo={t.titulo} ancho="ancho">
      {consulta.isPending ? (
        <div role="status" aria-label={t.cargando} className="grid gap-3">
          {Array.from({ length: 4 }, (_, indice) => (
            <Skeleton key={indice} className="h-14 w-full" />
          ))}
        </div>
      ) : null}

      {consulta.isError ? (
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(consulta.error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      ) : null}

      {meta ? (
        <Card role="region" aria-label={t.promedioEtiqueta}>
          <CardContent className="grid gap-4">
            <div className="grid gap-6 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] md:items-center">
              <div>
                <p className={cn(tipografia.etiqueta, 'text-texto-secundario')}>
                  {t.promedioEtiqueta}
                </p>
                {meta.totalResenas > 0 ? (
                  <p className="mt-1 flex items-center gap-2">
                    <Star
                      aria-hidden="true"
                      className="size-6 fill-acento text-acento"
                      strokeWidth={1.75}
                    />
                    <span className={cn(tipografia.titulo, 'text-tinta tabular-nums')}>
                      {Number(meta.promedio).toFixed(1)}
                    </span>
                    <span className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
                      · {t.conteo(meta.totalResenas)}
                    </span>
                  </p>
                ) : (
                  <p className={cn(tipografia.cuerpoFuerte, 'mt-1 text-texto-secundario')}>
                    {t.sinCalificaciones}
                  </p>
                )}
              </div>

              {meta.totalResenas > 0 && meta.distribucion ? (
                <BarrasDistribucion
                  distribucion={meta.distribucion}
                  totalResenas={meta.totalResenas}
                  seleccionada={calificacion}
                  alSeleccionar={(nivel) => elegirCalificacion(nivel)}
                />
              ) : null}
            </div>

            {meta.totalResenas > 0 ? (
              <div className="grid gap-3 border-t border-borde pt-4">
                <div role="group" aria-label={t.filtroEstrellas} className="flex flex-wrap gap-2">
                  <Chip
                    etiqueta={t.todasEstrellas}
                    seleccionado={calificacion === undefined}
                    alPresionar={() => elegirCalificacion(undefined)}
                  />
                  {NIVELES_ESTRELLAS.map((nivel) => (
                    <Chip
                      key={nivel}
                      etiqueta={t.estrellasCorto(nivel)}
                      seleccionado={calificacion === nivel}
                      alPresionar={() => elegirCalificacion(nivel)}
                    />
                  ))}
                </div>
                {meta.porBarbero && meta.porBarbero.length > 0 ? (
                  <ResumenBarberos
                    porBarbero={meta.porBarbero}
                    barberoId={barberoId}
                    alSeleccionar={elegirBarbero}
                  />
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {vacioSinFiltros ? <EstadoVacio icono={Star} texto={t.vacio} /> : null}
      {vacioConFiltros ? (
        <EstadoVacio
          icono={Star}
          texto={t.sinResultadosFiltro}
          textoAccion={t.limpiarFiltros}
          alAccion={limpiarFiltros}
          varianteAccion="outline"
        />
      ) : null}

      {resenas.length > 0 ? (
        modo === 'movil' ? (
          <ul className="grid gap-3">
            {resenas.map((resena) => (
              <li key={resena.id}>
                <Card>
                  <CardContent className="grid gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{resena.autor}</p>
                      <div className="flex items-center gap-1">
                        <Estrellas valor={resena.calificacion} />
                        {accion(resena)}
                      </div>
                    </div>
                    <p
                      className={cn(
                        tipografia.textoChico,
                        resena.comentario ? 'text-tinta' : 'italic text-texto-secundario',
                      )}
                    >
                      {resena.comentario ?? t.sinComentario}
                    </p>
                    <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {resena.barbero.nombreVisible} · {resena.servicio.nombre} ·{' '}
                      {formatearFecha(resena.creadoEn)}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <Card>
            <CardContent className="px-2">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.columnas.autor}</TableHead>
                    <TableHead>{t.columnas.calificacion}</TableHead>
                    <TableHead>{t.columnas.comentario}</TableHead>
                    <TableHead>{t.columnas.barbero}</TableHead>
                    <TableHead>{t.columnas.servicio}</TableHead>
                    <TableHead>{t.columnas.fecha}</TableHead>
                    <TableHead className="text-right">{t.columnas.acciones}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resenas.map((resena) => (
                    <TableRow key={resena.id} className="align-top">
                      <TableCell className="font-semibold text-tinta">{resena.autor}</TableCell>
                      <TableCell>
                        <Estrellas valor={resena.calificacion} />
                      </TableCell>
                      <TableCell
                        className={cn(
                          'max-w-xs whitespace-normal',
                          resena.comentario ? 'text-tinta' : 'italic text-texto-secundario',
                        )}
                      >
                        {resena.comentario ?? t.sinComentario}
                      </TableCell>
                      <TableCell className="text-texto-secundario">
                        {resena.barbero.nombreVisible}
                      </TableCell>
                      <TableCell className="text-texto-secundario">
                        {resena.servicio.nombre}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-texto-secundario">
                        {formatearFecha(resena.creadoEn)}
                      </TableCell>
                      <TableCell className="text-right">{accion(resena)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )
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
          <span className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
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

      <Dialog
        open={resenaEnReporte !== null}
        onOpenChange={(abierto) => !abierto && cerrarDialogo()}
      >
        <DialogContent
          etiquetaCerrar={t.cancelar}
          onCloseAutoFocus={(evento) => {
            evento.preventDefault();
            origen.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t.dialogoTitulo}</DialogTitle>
            <DialogDescription>{t.dialogoDescripcion}</DialogDescription>
          </DialogHeader>
          <form className="grid gap-4" onSubmit={enviarReporte} noValidate>
            {errorDialogo ? <AvisoError mensaje={errorDialogo} /> : null}
            <div className="grid gap-1.5">
              <div className="flex items-center gap-1">
                <Label htmlFor="motivo-reporte">{t.motivoEtiqueta}</Label>
                <AyudaInfo aria-label={textos.ayuda(t.motivoEtiqueta)}>{t.motivoAyuda}</AyudaInfo>
              </div>
              <Textarea
                id="motivo-reporte"
                rows={4}
                maxLength={MAXIMO_MOTIVO_REPORTE_RESENA}
                value={motivo}
                onChange={(evento) => {
                  setMotivo(evento.target.value);
                  setErrorMotivo(null);
                }}
                aria-invalid={errorMotivo !== null}
                aria-describedby="ayuda-motivo-reporte"
              />
              <div className="flex items-center justify-between gap-2">
                <span
                  id="ayuda-motivo-reporte"
                  className={cn(tipografia.textoChico, 'text-error')}
                  role={errorMotivo ? 'alert' : undefined}
                >
                  {errorMotivo}
                </span>
                <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {motivo.length}/{MAXIMO_MOTIVO_REPORTE_RESENA}
                </span>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={reporte.isPending}
                onClick={cerrarDialogo}
              >
                {t.cancelar}
              </Button>
              <Button type="submit" disabled={reporte.isPending}>
                {reporte.isPending ? t.enviandoReporte : t.enviarReporte}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Pagina>
  );
}
