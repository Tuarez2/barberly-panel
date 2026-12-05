// Avisos breves (PNL-01, Principio de UI 3): sonner con los tokens de identidad, 3 s, abajo a la
// derecha. Sin sombras (§4). Se monta una vez en la aplicación (T9.4).
import { CircleAlert, CircleCheck } from 'lucide-react';
import { Toaster, toast } from 'sonner';

export function Avisos() {
  return (
    <Toaster
      position="bottom-right"
      duration={3000}
      style={
        {
          '--normal-bg': 'var(--color-superficie)',
          '--normal-text': 'var(--color-tinta)',
          '--normal-border': 'var(--color-borde)',
          '--border-radius': 'var(--radius-boton)',
          fontFamily: 'var(--font-cuerpo)',
        } as React.CSSProperties
      }
      toastOptions={{ className: 'shadow-none' }}
    />
  );
}

export function avisarExito(texto: string) {
  toast(texto, {
    icon: <CircleCheck aria-hidden="true" strokeWidth={1.75} className="size-4 text-exito" />,
  });
}

export function avisarError(texto: string) {
  toast(texto, {
    icon: <CircleAlert aria-hidden="true" strokeWidth={1.75} className="size-4 text-error" />,
  });
}
