import { tipografia } from '@/tema';
import { cn } from '@/utilidades/cn';

// Ruta / (T1.18): pantalla provisional hasta que T1.19 agregue el inicio de sesion.
export function Bienvenida() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-fondo p-6">
      <section className="w-full max-w-md rounded-tarjeta border border-borde bg-superficie p-8">
        <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>Panel del propietario</p>
        <h1 className={cn(tipografia.tituloGrande, 'mt-2 text-tinta')}>Barberly</h1>
        <div aria-hidden="true" className="mt-4 h-px w-12 bg-acento" />
        <p className={cn(tipografia.cuerpo, 'mt-4 text-texto-secundario')}>
          Administra tu barbería desde aquí: agenda, servicios y personal en un solo lugar.
        </p>
      </section>
    </main>
  );
}
