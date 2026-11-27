// Espera mientras se renueva la sesion o se lee /usuarios/yo. Sin spinners (identidad-visual.md
// §6.1): la linea de acento late con suavidad, y se queda quieta si se pide reducir el movimiento.
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

export function EstadoCarga() {
  return (
    <main
      className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-fondo p-6"
      aria-busy="true"
    >
      <p className={cn(tipografia.subtitulo, 'text-tinta')} role="status">
        {textos.carga}
      </p>
      <div aria-hidden="true" className="h-px w-12 bg-acento motion-safe:animate-pulse" />
    </main>
  );
}
