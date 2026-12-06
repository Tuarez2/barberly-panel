// Estados de carga y error de Horarios y del horario propio del barbero (ADM-05, Principio de UI 5).
import { EstadoError } from '@/componentes/estado-error';
import { Skeleton } from '@/componentes/ui/skeleton';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.horarios;

export function CargaHorarios() {
  return (
    <div role="status" aria-label={t.cargando} className="grid gap-3">
      {Array.from({ length: 7 }, (_, indice) => (
        <Skeleton key={indice} className="h-14 w-full" />
      ))}
    </div>
  );
}

export function ErrorHorarios({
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
