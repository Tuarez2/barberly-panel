// /gestion/resenas (E4B.F, T8.17, D-57, RN-RES-C): vista de reseñas de la barberia en solo lectura
// para el propietario, con resumen (promedio y conteo), tabla paginada y accion para reportar.
import { Flag, Star } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';

import { ErrorApi } from '@/api/cliente';
import { esquemaReportarResena, MAXIMO_MOTIVO_REPORTE_RESENA, type Resena } from '@/api/contrato';
import { useReportarResena, useResenasBarberia } from '@/api/resenas';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { Button } from '@/componentes/ui/button';
import { Label } from '@/componentes/ui/label';
import { Textarea } from '@/componentes/ui/textarea';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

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
  const [avisoInfo, setAvisoInfo] = useState<string | null>(null);
  const [reportadas, setReportadas] = useState<Record<string, true>>({});

  const consulta = useResenasBarberia(barberiaId, pagina);
  const reporte = useReportarResena(barberiaId ?? '');

  const abrirDialogo = (resena: Resena) => {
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
          setAvisoInfo(t.reportadaOk);
          setResenaEnReporte(null);
          setMotivo('');
        },
        onError: (error) => {
          if (error instanceof ErrorApi && error.codigo === 'RESENA_YA_REPORTADA') {
            setReportadas((prev) => ({ ...prev, [resenaEnReporte.id]: true }));
            setAvisoInfo(t.yaReportada);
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

  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <Link
          to="/gestion"
          className={cn(tipografia.textoChico, 'font-semibold text-texto-primario hover:underline')}
        >
          ← {textos.gestion.volver}
        </Link>
        <h1 className={cn(tipografia.tituloGrande, 'text-tinta')}>{t.titulo}</h1>
        <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{t.subtitulo}</p>
      </div>

      {avisoInfo ? <AvisoExito mensaje={avisoInfo} /> : null}

      {consulta.isPending ? (
        <p className={cn(tipografia.cuerpo, 'text-texto-secundario')} role="status">
          {t.cargando}
        </p>
      ) : null}

      {consulta.isError ? (
        <div className="grid justify-items-start gap-4">
          <AvisoError mensaje={`${t.errorCarga} ${mensajeDeError(consulta.error)}`} />
          <Button type="button" variant="outline" onClick={() => void consulta.refetch()}>
            {t.reintentar}
          </Button>
        </div>
      ) : null}

      {meta ? (
        <section
          aria-label={t.promedioEtiqueta}
          className="flex flex-wrap items-center justify-between gap-4 rounded-tarjeta border border-borde bg-superficie px-5 py-4"
        >
          <div>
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
          </div>
        </section>
      ) : null}

      {consulta.data && resenas.length === 0 ? (
        <p
          className={cn(
            tipografia.cuerpo,
            'rounded-tarjeta border border-borde bg-superficie p-5 text-texto-secundario',
          )}
        >
          {t.sinResenas}
        </p>
      ) : null}

      {resenas.length > 0 ? (
        <div className="grid gap-4">
          <div className="overflow-x-auto rounded-tarjeta border border-borde bg-superficie">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-borde bg-fondo/60">
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.autor}
                  </th>
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.calificacion}
                  </th>
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.comentario}
                  </th>
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.barbero}
                  </th>
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.servicio}
                  </th>
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.fecha}
                  </th>
                  <th className={cn(tipografia.etiqueta, 'px-4 py-3 text-texto-secundario')}>
                    {t.columnas.acciones}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borde">
                {resenas.map((resena) => {
                  const yaReportada = Boolean(reportadas[resena.id]);
                  return (
                    <tr key={resena.id} className="align-top">
                      <td className={cn(tipografia.textoChico, 'px-4 py-3 font-medium text-tinta')}>
                        {resena.autor}
                      </td>
                      <td className="px-4 py-3">
                        <Estrellas valor={resena.calificacion} />
                      </td>
                      <td
                        className={cn(
                          tipografia.textoChico,
                          'max-w-xs px-4 py-3',
                          resena.comentario ? 'text-tinta' : 'italic text-texto-secundario',
                        )}
                      >
                        {resena.comentario ?? t.sinComentario}
                      </td>
                      <td className={cn(tipografia.textoChico, 'px-4 py-3 text-texto-secundario')}>
                        {resena.barbero.nombreVisible}
                      </td>
                      <td className={cn(tipografia.textoChico, 'px-4 py-3 text-texto-secundario')}>
                        {resena.servicio.nombre}
                      </td>
                      <td
                        className={cn(
                          tipografia.textoChico,
                          'whitespace-nowrap px-4 py-3 text-texto-secundario',
                        )}
                      >
                        {formatearFecha(resena.creadoEn)}
                      </td>
                      <td className="px-4 py-3">
                        {yaReportada ? (
                          <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                            {t.yaReportada}
                          </span>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => abrirDialogo(resena)}
                          >
                            <Flag aria-hidden="true" className="mr-1.5 size-3.5" />
                            {t.reportar}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPaginas > 1 ? (
            <div className="flex items-center justify-between gap-4">
              <Button
                type="button"
                variant="outline"
                disabled={pagina <= 1}
                onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
              >
                {t.anterior}
              </Button>
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.paginaDe(pagina, totalPaginas)}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={pagina >= totalPaginas}
                onClick={() => setPagina((actual) => Math.min(totalPaginas, actual + 1))}
              >
                {t.siguiente}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {resenaEnReporte ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-reportar-resena"
        >
          <div className="w-full max-w-md rounded-tarjeta border border-borde bg-superficie p-6 shadow-lg">
            <h2 id="titulo-reportar-resena" className={cn(tipografia.subtitulo, 'text-tinta')}>
              {t.dialogoTitulo}
            </h2>
            <p className={cn(tipografia.textoChico, 'mt-1 text-texto-secundario')}>
              {t.dialogoDescripcion}
            </p>
            <form className="mt-4 grid gap-4" onSubmit={enviarReporte} noValidate>
              {errorDialogo ? <AvisoError mensaje={errorDialogo} /> : null}
              <div className="grid gap-1.5">
                <Label htmlFor="motivo-reporte">{t.motivoEtiqueta}</Label>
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
                    className={cn(
                      tipografia.textoChico,
                      errorMotivo ? 'text-error' : 'text-texto-secundario',
                    )}
                    role={errorMotivo ? 'alert' : undefined}
                  >
                    {errorMotivo ?? t.motivoAyuda}
                  </span>
                  <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {motivo.length}/{MAXIMO_MOTIVO_REPORTE_RESENA}
                  </span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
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
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
