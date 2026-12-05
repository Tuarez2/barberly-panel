// Estados de carga y error compartidos por las pantallas de la barberia (el Resumen reemplaza al
// antiguo hub /gestion, T9.5).
import { AvisoError } from '@/componentes/aviso-error';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.gestion;

export function CargaGestion() {
  return (
    <p className={cn(tipografia.cuerpo, 'text-texto-secundario')} role="status">
      {t.cargando}
    </p>
  );
}

export function ErrorGestion({
  error,
  alReintentar,
}: {
  error: unknown;
  alReintentar: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-4">
      <AvisoError mensaje={`${t.errorCarga} ${mensajeDeError(error)}`} />
      <Button type="button" variant="outline" onClick={alReintentar}>
        {t.reintentar}
      </Button>
    </div>
  );
}
