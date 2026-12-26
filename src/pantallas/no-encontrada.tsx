// Ruta desconocida con sesión (panel-2.md, D-155): página 404 dentro del marco, con ícono, salida
// al Resumen y campana en escritorio (una sola vez por pantalla).
import { Compass } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router';

import { BotonCampana } from '@/componentes/boton-campana';
import { EstadoVacio } from '@/componentes/estado-vacio';
import type { ContextoMarcoPanel } from '@/componentes/marco-panel';
import { textos } from '@/textos';

export function NoEncontrada() {
  const navegar = useNavigate();
  const marco = useOutletContext<ContextoMarcoPanel | null>() ?? null;

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl">
      <div className="grid w-full max-w-5xl gap-4">
        {marco?.mostrarCampanaEnEncabezado ? (
          <div className="flex justify-end">
            <BotonCampana noLeidas={marco.notificacionesNoLeidas} />
          </div>
        ) : null}
        <EstadoVacio
          icono={Compass}
          texto={textos.noEncontrada.texto}
          textoAccion={textos.noEncontrada.accion}
          alAccion={() => void navegar('/resumen', { replace: true })}
        />
      </div>
    </div>
  );
}
