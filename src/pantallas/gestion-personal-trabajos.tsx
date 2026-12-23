// Pestaña Trabajos en /equipo/:membresiaId (E4D.F, T10.26, D-74): cuadrícula del portafolio del
// barbero, filtro por estilo, respaldo de consentimiento y eliminación con confirmación.
import { Images, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { urlArchivo } from '@/api/cliente';
import {
  type CodigoEstiloCorte,
  type ElementoPersonal,
  ESTILOS_CORTE,
  type FotoPortafolio,
  MAXIMO_FOTOS_PORTAFOLIO,
} from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import {
  nombreEstiloCorte,
  useEliminarFotoPortafolio,
  usePortafolioBarbero,
} from '@/api/portafolio';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/componentes/ui/alert-dialog';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.detallePersonal.trabajos;
const ZONA_HORARIA_DEFECTO = 'America/Guayaquil';

function formatearFecha(iso: string, zonaHoraria: string): string {
  return new Intl.DateTimeFormat('es-EC', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: zonaHoraria,
  }).format(new Date(iso));
}

export function TrabajosBarbero({
  barberiaId,
  barbero,
}: {
  barberiaId: string;
  barbero: NonNullable<ElementoPersonal['barbero']>;
}) {
  const [estilo, setEstilo] = useState<CodigoEstiloCorte | undefined>(undefined);
  const [fotoPorEliminar, setFotoPorEliminar] = useState<FotoPortafolio | null>(null);
  const [errorEliminacion, setErrorEliminacion] = useState<string | null>(null);

  const zonaHoraria = useBarberiaGestion().data?.zonaHoraria ?? ZONA_HORARIA_DEFECTO;
  const consulta = usePortafolioBarbero(barberiaId, barbero.id, estilo);
  // D-131: solo se ofrecen los estilos con fotos. Sale de la consulta sin filtro, que no cambia al
  // elegir uno.
  const sinFiltro = usePortafolioBarbero(barberiaId, barbero.id);
  const conFotos = new Set(sinFiltro.data?.pages[0]?.meta.estilosConFotos);
  const filtros = ESTILOS_CORTE.filter(
    (opcion) => opcion.codigo === estilo || conFotos.has(opcion.codigo),
  );
  const eliminacion = useEliminarFotoPortafolio(barberiaId, barbero.id);

  const paginas = consulta.data?.pages ?? [];
  const fotos = paginas.flatMap((pagina) => pagina.datos);
  const total = paginas[0]?.meta.total ?? 0;

  const confirmarEliminacion = () => {
    if (!fotoPorEliminar) return;
    const id = fotoPorEliminar.id;
    setFotoPorEliminar(null);
    setErrorEliminacion(null);
    eliminacion.mutate(id, {
      onSuccess: () => {
        avisarExito(t.eliminada);
      },
      onError: (error) => {
        setErrorEliminacion(mensajeDeError(error));
      },
    });
  };

  return (
    <section aria-labelledby="titulo-trabajos-barbero" className="grid gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="grid gap-1">
          <h2 id="titulo-trabajos-barbero" className={cn(tipografia.subtitulo, 'text-tinta')}>
            {t.titulo}
          </h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.subtitulo}</p>
        </div>
        {consulta.data ? (
          <p className={cn(tipografia.textoChico, 'cifra font-medium text-texto-secundario')}>
            {estilo ? t.contadorFiltro(total) : t.contador(total, MAXIMO_FOTOS_PORTAFOLIO)}
          </p>
        ) : null}
      </div>

      <div role="group" aria-label={t.filtroEtiqueta} className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-pressed={estilo === undefined}
          onClick={() => setEstilo(undefined)}
          className={cn(
            tipografia.textoChico,
            'inline-flex min-h-11 cursor-pointer items-center rounded-chico border px-3 py-1.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
            estilo === undefined
              ? 'border-tinta bg-tinta text-fondo'
              : 'border-borde bg-fondo text-tinta hover:bg-superficie',
          )}
        >
          {t.todos}
        </button>
        {filtros.map((opcion) => {
          const activo = estilo === opcion.codigo;
          return (
            <button
              key={opcion.codigo}
              type="button"
              aria-pressed={activo}
              onClick={() => setEstilo(opcion.codigo)}
              className={cn(
                tipografia.textoChico,
                'inline-flex min-h-11 cursor-pointer items-center rounded-chico border px-3 py-1.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                activo
                  ? 'border-tinta bg-tinta text-fondo'
                  : 'border-borde bg-fondo text-tinta hover:bg-superficie',
              )}
            >
              {opcion.nombre}
            </button>
          );
        })}
      </div>

      {errorEliminacion ? <AvisoError mensaje={errorEliminacion} /> : null}

      {consulta.isPending ? (
        <div
          role="status"
          aria-label={t.cargando}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({ length: 3 }).map((_, indice) => (
            <Skeleton key={indice} className="h-80 w-full rounded-mediano" />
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

      {consulta.data && fotos.length === 0 ? (
        <EstadoVacio icono={Images} texto={estilo ? t.vacioEstilo : t.vacio} />
      ) : null}

      {fotos.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fotos.map((foto) => {
            const nombreEstilo = nombreEstiloCorte(foto.estilo);
            const fechaSubida = formatearFecha(foto.creadaEn, zonaHoraria);
            const confirmadoPor = foto.consentimiento?.confirmadoPorNombre ?? barbero.nombreVisible;
            const fechaConsentimiento = formatearFecha(
              foto.consentimiento?.confirmadoEn ?? foto.creadaEn,
              zonaHoraria,
            );
            const eliminandoEsta = eliminacion.isPending && eliminacion.variables === foto.id;

            return (
              <Card key={foto.id} className="overflow-hidden py-0">
                <img
                  src={urlArchivo(foto.url)}
                  alt={t.altFoto(nombreEstilo, barbero.nombreVisible)}
                  loading="lazy"
                  className="aspect-square w-full border-b border-borde bg-fondo object-cover"
                />
                <CardContent className="grid gap-3 py-4">
                  <div className="flex items-start justify-between gap-2">
                    <Badge variant="neutra">{nombreEstilo}</Badge>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={eliminacion.isPending}
                      aria-busy={eliminandoEsta}
                      aria-label={t.eliminarFoto(nombreEstilo)}
                      onClick={() => {
                        setErrorEliminacion(null);
                        setFotoPorEliminar(foto);
                      }}
                    >
                      <Trash2 aria-hidden="true" strokeWidth={1.75} />
                      {eliminandoEsta ? t.eliminando : t.eliminar}
                    </Button>
                  </div>

                  {foto.descripcion ? (
                    <p className={cn(tipografia.cuerpo, 'text-tinta')}>{foto.descripcion}</p>
                  ) : null}

                  <div className="grid gap-1 border-t border-borde pt-2">
                    <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {t.subidaEl(fechaSubida)}
                    </p>
                    <p
                      className={cn(
                        tipografia.textoChico,
                        'flex items-start gap-1.5 text-texto-secundario',
                      )}
                    >
                      <ShieldCheck
                        aria-hidden="true"
                        strokeWidth={1.75}
                        className="mt-0.5 size-4 shrink-0"
                      />
                      <span>{t.consentimiento(confirmadoPor, fechaConsentimiento)}</span>
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {consulta.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="outline"
            disabled={consulta.isFetchingNextPage}
            aria-busy={consulta.isFetchingNextPage}
            onClick={() => void consulta.fetchNextPage()}
          >
            {consulta.isFetchingNextPage ? t.cargandoMas : t.cargarMas}
          </Button>
        </div>
      ) : null}

      <AlertDialog
        open={fotoPorEliminar !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setFotoPorEliminar(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.eliminarTitulo}</AlertDialogTitle>
            <AlertDialogDescription>{t.eliminarDescripcion}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{textos.guardado.cancelar}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarEliminacion}>
              {t.eliminarConfirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
