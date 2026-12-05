// /resenas (E4B.F, T8.17, D-57, RN-RES-C): vista de reseñas de la barberia en solo lectura
// para el propietario, con resumen (promedio y conteo), tabla paginada y accion para reportar.
import { ChevronLeft, ChevronRight, Flag, Star } from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';

import { ErrorApi } from '@/api/cliente';
import { esquemaReportarResena, MAXIMO_MOTIVO_REPORTE_RESENA, type Resena } from '@/api/contrato';
import { useReportarResena, useResenasBarberia } from '@/api/resenas';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { AyudaInfo } from '@/componentes/ayuda-info';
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
      <span className={cn(tipografia.textoChico, 'font-semibold text-tinta')}>{valor}</span>
    </span>
  );
}

export function GestionResenas() {
  const { barberiaId } = useBarberiaActiva();
  const [pagina, setPagina] = useState(1);
  const [resenaEnReporte, setResenaEnReporte] = useState<Resena | null>(null);
  const [motivo, setMotivo] = useState('');
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const modo = useModoMenu();
  const [reportadas, setReportadas] = useState<Record<string, true>>({});

  const consulta = useResenasBarberia(barberiaId, pagina);
  const reporte = useReportarResena(barberiaId ?? '');

  // Radix solo devuelve el foco a un DialogTrigger; aqui el boton es de la fila.
  const origen = useRef<HTMLElement | null>(null);

  const abrirDialogo = (resena: Resena) => {
    origen.current = document.activeElement as HTMLElement | null;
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
  const vacio = consulta.data !== undefined && resenas.length === 0;

  const accion = (resena: Resena) =>
    reportadas[resena.id] ? (
      <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.yaReportada}</span>
    ) : (
      <Button
        type="button"
        variant="outline"
        aria-label={t.reportarDe(resena.autor)}
        onClick={() => abrirDialogo(resena)}
      >
        <Flag aria-hidden="true" strokeWidth={1.75} />
        {t.reportar}
      </Button>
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
          <CardContent>
            <p className={cn(tipografia.etiqueta, 'text-texto-secundario')}>{t.promedioEtiqueta}</p>
            {meta.totalResenas > 0 ? (
              <p className="mt-1 flex items-center gap-2">
                <Star
                  aria-hidden="true"
                  className="size-6 fill-acento text-acento"
                  strokeWidth={1.75}
                />
                <span className={cn(tipografia.titulo, 'text-tinta')}>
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
          </CardContent>
        </Card>
      ) : null}

      {vacio ? <EstadoVacio icono={Star} texto={t.vacio} /> : null}

      {resenas.length > 0 ? (
        modo === 'movil' ? (
          <ul className="grid gap-3">
            {resenas.map((resena) => (
              <li key={resena.id}>
                <Card>
                  <CardContent className="grid gap-2">
                    <div className="flex items-center justify-between gap-3">
                      <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{resena.autor}</p>
                      <Estrellas valor={resena.calificacion} />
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
                    <div>{accion(resena)}</div>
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
