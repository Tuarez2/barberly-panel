// Ruta / (T1.19): inicio provisional del propietario hasta tener el Resumen (17:990).
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

export function Inicio() {
  const { perfil } = useSesion();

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
        <h1 className={cn(tipografia.tituloGrande, 'text-tinta')}>
          {textos.inicio.saludo(perfil?.nombre ?? '')}
        </h1>
        <div aria-hidden="true" className="mt-4 h-px w-12 bg-acento" />
        <p className={cn(tipografia.cuerpo, 'mt-4 text-texto-secundario')}>
          {textos.inicio.mensaje}
        </p>
      </section>
    </main>
  );
}
