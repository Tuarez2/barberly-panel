// Por aprobar (O1, D-80): bloqueos de los barberos que esperan al propietario, arriba de Feriados y
// cierres. Aprobar es directo; Rechazar pide confirmación (borra el bloqueo y avisa al barbero).
// Editar abre el mismo formulario de los cierres.
import { Clock3 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useAprobarBloqueo, usePendientes, useRechazarBloqueo } from '@/api/bloqueos';
import type { Bloqueo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/componentes/ui/alert-dialog';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { etiquetaCierre, rutaEditarCierre, textoErrorCierre } from './cierres-utilidades';

const t = textos.cierres;

interface PropsFila {
  bloqueo: Bloqueo;
  barberiaId: string;
  zona: string;
  nombreBarbero: string | null;
  alError: (mensaje: string | null) => void;
}

function FilaPendiente({ bloqueo, barberiaId, zona, nombreBarbero, alError }: PropsFila) {
  const [abierto, setAbierto] = useState(false);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const aprobar = useAprobarBloqueo(barberiaId);
  const rechazar = useRechazarBloqueo(barberiaId);
  const etiqueta = etiquetaCierre(bloqueo.iniciaEn, bloqueo.terminaEn, zona);
  const ocupado = aprobar.isPending || rechazar.isPending;

  function alAprobar() {
    alError(null);
    aprobar.mutate(bloqueo.id, {
      onSuccess: () => avisarExito(t.aprobado),
      onError: (e) => alError(textoErrorCierre(e, t.erroresDecision)),
    });
  }

  function alRechazar() {
    setErrorDialogo(null);
    rechazar.mutate(bloqueo.id, {
      onSuccess: () => {
        setAbierto(false);
        avisarExito(t.rechazado);
      },
      onError: (e) => setErrorDialogo(textoErrorCierre(e, t.erroresDecision)),
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <Clock3 aria-hidden="true" strokeWidth={1.75} className="size-6 shrink-0 text-acento-texto" />
      <div className="grid min-w-0 flex-1 basis-48">
        <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{etiqueta}</span>
        <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {nombreBarbero ?? t.barberoDesconocido} · {bloqueo.motivo ?? t.sinMotivo}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          aria-label={t.aprobarDe(etiqueta)}
          disabled={ocupado}
          onClick={alAprobar}
        >
          {aprobar.isPending ? t.aprobando : t.aprobar}
        </Button>
        <AlertDialog
          open={abierto}
          onOpenChange={(valor) => {
            setAbierto(valor);
            if (!valor) setErrorDialogo(null);
          }}
        >
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              aria-label={t.rechazarDe(etiqueta)}
              disabled={ocupado}
            >
              {t.rechazar}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.rechazarTitulo}</AlertDialogTitle>
              <AlertDialogDescription>
                {etiqueta}. {t.rechazarDescripcion}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {errorDialogo ? (
              <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
                {errorDialogo}
              </p>
            ) : null}
            <AlertDialogFooter>
              <AlertDialogCancel>{t.volver}</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                disabled={rechazar.isPending}
                onClick={(evento) => {
                  evento.preventDefault();
                  alRechazar();
                }}
              >
                {rechazar.isPending ? t.rechazando : t.rechazarConfirmar}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <Button asChild variant="ghost" className="text-tinta underline underline-offset-2">
          <Link
            to={rutaEditarCierre(bloqueo.id)}
            state={{ bloqueo }}
            aria-label={t.editarDe(etiqueta)}
          >
            {t.editar}
          </Link>
        </Button>
      </div>
    </li>
  );
}

interface Props {
  barberiaId: string;
  zona: string;
  nombreDe: (barberoId: string | null) => string | null;
}

// Sin pendientes (o mientras carga) no se muestra nada: la lista de cierres sigue igual.
export function SeccionPorAprobar({ barberiaId, zona, nombreDe }: Props) {
  const pendientes = usePendientes(barberiaId);
  const [error, setError] = useState<string | null>(null);
  const datos = pendientes.data?.datos ?? [];
  if (datos.length === 0) return null;

  return (
    <section
      aria-labelledby="titulo-por-aprobar"
      className="grid gap-2 rounded-chico border-2 border-acento p-4"
    >
      <h2 id="titulo-por-aprobar" className={cn(tipografia.titulo, 'text-tinta')}>
        {t.porAprobarTitulo} ({pendientes.data?.total ?? datos.length})
      </h2>
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.porAprobarAyuda}</p>
      {error ? <AvisoError mensaje={error} /> : null}
      <ul aria-label={t.porAprobarLista} className="divide-y divide-borde">
        {datos.map((bloqueo) => (
          <FilaPendiente
            key={bloqueo.id}
            bloqueo={bloqueo}
            barberiaId={barberiaId}
            zona={zona}
            nombreBarbero={nombreDe(bloqueo.barberoId)}
            alError={setError}
          />
        ))}
      </ul>
    </section>
  );
}
