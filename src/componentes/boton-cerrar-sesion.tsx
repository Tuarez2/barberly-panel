// AUT-03: cierra la sesion; la proteccion de rutas lleva despues a /iniciar-sesion.
import { LogOut } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';

interface Props {
  variante?: 'default' | 'outline';
  className?: string;
  // Solo el ícono (menú compacto); el nombre accesible se mantiene.
  soloIcono?: boolean;
}

export function BotonCerrarSesion({ variante = 'outline', className, soloIcono = false }: Props) {
  const { salir } = useSesion();
  const [saliendo, setSaliendo] = useState(false);

  return (
    <Button
      type="button"
      variant={variante}
      className={className}
      disabled={saliendo}
      aria-busy={saliendo}
      aria-label={soloIcono ? textos.cerrarSesion : undefined}
      onClick={() => {
        setSaliendo(true);
        void salir();
      }}
    >
      <LogOut aria-hidden="true" strokeWidth={1.75} />
      {soloIcono ? null : saliendo ? textos.cerrandoSesion : textos.cerrarSesion}
    </Button>
  );
}
