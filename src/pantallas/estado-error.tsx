// La sesion o el perfil no se pudieron leer por red o servidor: la sesion se conserva (D-12) y se
// ofrece reintentar o cerrarla.
import { AvisoError } from '@/componentes/aviso-error';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

interface Props {
  error: unknown;
  alReintentar: () => void;
}

export function EstadoError({ error, alReintentar }: Props) {
  return (
    <MarcoAcceso titulo={textos.error.titulo}>
      <div className="grid gap-4">
        <AvisoError mensaje={mensajeDeError(error)} />
        <div className="grid gap-2">
          <Button type="button" onClick={alReintentar}>
            {textos.error.reintentar}
          </Button>
          <BotonCerrarSesion />
        </div>
      </div>
    </MarcoAcceso>
  );
}
