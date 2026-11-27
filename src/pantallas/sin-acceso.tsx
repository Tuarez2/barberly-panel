// /sin-acceso (HU-AUT-02, D-10): usuario con sesion y sin membresia PROPIETARIO activa. No llega a
// ninguna pantalla de administracion.
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { textos } from '@/textos';

export function SinAcceso() {
  return (
    <MarcoAcceso titulo={textos.sinAcceso.titulo} subtitulo={textos.sinAcceso.mensaje}>
      <div className="grid gap-2" data-testid="acciones-sin-acceso">
        {/* T1.20 (AUT-10, D-13): aqui va el boton Registrar barberia, antes de Cerrar sesion. */}
        <BotonCerrarSesion />
      </div>
    </MarcoAcceso>
  );
}
