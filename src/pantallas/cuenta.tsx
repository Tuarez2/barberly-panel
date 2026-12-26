// Ruta /cuenta (E4D.BU, D-153): permite eliminar la cuenta cuando el usuario ya no tiene
// barberías activas (p. ej. tras cerrar o transferir, desde /sin-acceso). Usa guardia ConSesion y
// MarcoAcceso. Si tiene barberías cerradas dentro del plazo de reapertura, avisa antes.
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';

import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { SeccionEliminarCuenta } from '@/pantallas/editar-perfil-eliminar';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

export function Cuenta() {
  const { perfil, esPropietario } = useSesion();
  const t = textos.cuenta;
  const cerradas = perfil?.barberiasCerradas ?? [];
  const metodoAcceso = perfil ? almacenSesion.metodoAcceso(perfil.id) : null;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
        {perfil ? (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-0.5 rounded-chico border border-borde bg-fondo px-4 py-3">
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.correoEtiqueta}
            </span>
            <span className={cn(tipografia.cuerpoFuerte, 'break-all text-tinta')}>
              {perfil.correo}
            </span>
          </div>
        ) : null}

        {cerradas.length > 0 ? (
          <div
            role="status"
            className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 rounded-chico border border-borde-secundario bg-fondo p-4"
          >
            <p className={cn(tipografia.cuerpoFuerte, 'flex items-center gap-2 text-tinta')}>
              <AlertTriangle
                aria-hidden="true"
                strokeWidth={1.75}
                className="size-4 shrink-0 text-acento-texto"
              />
              {t.avisoCerradasTitulo}
            </p>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.avisoCerradas(cerradas.length)}
            </p>
          </div>
        ) : null}

        {perfil ? (
          <SeccionEliminarCuenta correo={perfil.correo} metodoAcceso={metodoAcceso} />
        ) : null}

        <Button asChild variant="outline" className="w-full sm:w-auto sm:justify-self-start">
          <Link to={esPropietario ? '/perfil' : '/sin-acceso'}>
            <ArrowLeft aria-hidden="true" strokeWidth={1.75} className="size-4" />
            {t.volver}
          </Link>
        </Button>
      </div>
    </MarcoAcceso>
  );
}
