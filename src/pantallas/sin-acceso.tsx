// /sin-acceso (HU-AUT-02, D-10): usuario con sesion y sin membresia PROPIETARIO activa. No llega a
// ninguna pantalla de administracion; puede registrar su barberia (AUT-10, D-13).
import { Link } from 'react-router';

import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { textos } from '@/textos';

export function SinAcceso() {
  return (
    <MarcoAcceso titulo={textos.sinAcceso.titulo} subtitulo={textos.sinAcceso.mensaje}>
      <div className="grid gap-2" data-testid="acciones-sin-acceso">
        <Button asChild>
          <Link to="/registrar-barberia">{textos.sinAcceso.registrar}</Link>
        </Button>
        <BotonCerrarSesion />
      </div>
    </MarcoAcceso>
  );
}
