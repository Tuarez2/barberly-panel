// AUT-03: cierra la sesion; la proteccion de rutas lleva despues a /iniciar-sesion.
import { LogOut } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';

interface Props {
  variante?: 'default' | 'outline';
  className?: string;
}

export function BotonCerrarSesion({ variante = 'outline', className }: Props) {
  const { salir } = useSesion();
  const [saliendo, setSaliendo] = useState(false);

  return (
    <Button
      type="button"
      variant={variante}
      className={className}
      disabled={saliendo}
      aria-busy={saliendo}
      onClick={() => {
        setSaliendo(true);
        void salir();
      }}
    >
      <LogOut aria-hidden="true" strokeWidth={1.75} />
      {saliendo ? textos.cerrandoSesion : textos.cerrarSesion}
    </Button>
  );
}
