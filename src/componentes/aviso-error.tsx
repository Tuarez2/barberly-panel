// Error general de un formulario (credenciales, demasiados intentos, red...), en español.
import { CircleAlert } from 'lucide-react';

import { Alert, AlertDescription } from '@/componentes/ui/alert';

export function AvisoError({ mensaje }: { mensaje: string }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" strokeWidth={1.75} />
      <AlertDescription>{mensaje}</AlertDescription>
    </Alert>
  );
}
