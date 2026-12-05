// Ruta /resumen: contenido provisional del propietario hasta tener el Resumen (T9.5, 17:990). Vive
// dentro del marco del panel; la barberia activa se ve y se cambia en el conmutador (AUT-09).
import { Link } from 'react-router';

import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

export function Inicio() {
  const { perfil } = useSesion();

  return (
    <section className="mx-auto w-full max-w-5xl">
      <h1 className={cn(tipografia.tituloGrande, 'text-tinta')}>
        {textos.inicio.saludo(perfil?.nombre ?? '')}
      </h1>
      <div aria-hidden="true" className="mt-4 h-px w-12 bg-acento" />
      <p className={cn(tipografia.cuerpo, 'mt-4 text-texto-secundario')}>{textos.inicio.mensaje}</p>
      <p className={cn(tipografia.textoChico, 'mt-8')}>
        <Link to="/perfil" className="font-semibold text-texto-primario hover:underline">
          {textos.inicio.editarPerfil}
        </Link>
      </p>
    </section>
  );
}
