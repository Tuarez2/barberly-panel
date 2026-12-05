// Redirección con `replace` que conserva los parámetros de la ruta y la búsqueda (/gestion/* → rutas
// nuevas, panel-2.md).
import { generatePath, Navigate, useLocation, useParams } from 'react-router';

export function Redireccion({ a }: { a: string }) {
  const parametros = useParams();
  const { search } = useLocation();
  return <Navigate to={`${generatePath(a, parametros)}${search}`} replace />;
}
