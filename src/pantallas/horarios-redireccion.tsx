// /equipo/:membresiaId/horarios/:dia (rutas viejas de un día, ADM-06): lleva a la pestaña del
// barbero en /horarios. El id del barbero sale de la membresía, con los datos que usa Equipo.
import { Navigate, useParams } from 'react-router';

import { usePersonal } from '@/api/personal';

import { CargaHorarios, ErrorHorarios } from './horarios-estados';

export function RedireccionHorarioBarbero() {
  const { membresiaId } = useParams();
  const personal = usePersonal();

  if (personal.isError) {
    return <ErrorHorarios error={personal.error} alReintentar={() => void personal.refetch()} />;
  }
  if (!personal.data) return <CargaHorarios />;

  const barberoId = personal.data.datos.find((item) => item.membresiaId === membresiaId)?.barbero
    ?.id;
  return <Navigate to={barberoId ? `/horarios?barbero=${barberoId}` : '/horarios'} replace />;
}
