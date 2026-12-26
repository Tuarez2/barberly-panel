// Confirmacion de un formulario guardado, en español. role="status" para lectores de pantalla.
import { CircleCheck } from 'lucide-react';

import { Alert, AlertDescription } from '@/componentes/ui/alert';

export function AvisoExito({ mensaje }: { mensaje: string }) {
  return (
    <Alert variant="success" role="status">
      <CircleCheck aria-hidden="true" strokeWidth={1.75} />
      <AlertDescription>{mensaje}</AlertDescription>
    </Alert>
  );
}
