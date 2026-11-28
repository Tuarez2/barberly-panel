// Ruta / (T1.19, T1.20): inicio provisional del propietario hasta tener el Resumen (17:990). Muestra
// la barberia activa (AUT-09) y los enlaces al perfil (AUT-05, AUT-06).
import { Link } from 'react-router';

import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const ENLACE = 'font-semibold text-texto-primario hover:underline';

export function Inicio() {
  const { perfil } = useSesion();
  const { propias, membresia } = useBarberiaActiva();

  return (
    <main className="min-h-dvh bg-fondo">
      <header className="flex items-center justify-between border-b border-borde bg-superficie px-6 py-4">
        <div>
          <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>{textos.marca.etiqueta}</p>
          <p className={cn(tipografia.subtitulo, 'text-tinta')}>{textos.marca.nombre}</p>
        </div>
        <BotonCerrarSesion />
      </header>
      <section className="mx-auto max-w-3xl px-6 py-10">
        <p className={cn(tipografia.etiqueta, 'text-texto-secundario')}>
          {textos.inicio.barberiaActiva}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className={cn(tipografia.subtitulo, 'text-tinta')} data-testid="barberia-activa">
            {membresia?.barberia.nombre}
          </p>
          {propias.length > 1 ? (
            <Link to="/elegir-barberia" className={cn(tipografia.textoChico, ENLACE)}>
              {textos.inicio.cambiarBarberia}
            </Link>
          ) : null}
        </div>
        <h1 className={cn(tipografia.tituloGrande, 'mt-8 text-tinta')}>
          {textos.inicio.saludo(perfil?.nombre ?? '')}
        </h1>
        <div aria-hidden="true" className="mt-4 h-px w-12 bg-acento" />
        <p className={cn(tipografia.cuerpo, 'mt-4 text-texto-secundario')}>
          {textos.inicio.mensaje}
        </p>
        <nav className={cn(tipografia.textoChico, 'mt-8 flex gap-6')}>
          <Link to="/perfil/editar" className={ENLACE}>
            {textos.inicio.editarPerfil}
          </Link>
          <Link to="/perfil/clave" className={ENLACE}>
            {textos.inicio.cambiarClave}
          </Link>
        </nav>
      </section>
    </main>
  );
}
