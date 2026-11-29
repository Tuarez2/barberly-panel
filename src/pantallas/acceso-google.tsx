// "Continuar con Google" y el separador hacia el formulario de correo (D-40), comunes a inicio de
// sesion y registro.
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { cn } from '@/utilidades/cn';

interface Props {
  texto: string;
  separador: string;
  ocupado: boolean;
  alPulsar: () => void;
}

export function AccesoGoogle({ texto, separador, ocupado, alPulsar }: Props) {
  return (
    <>
      <Button type="button" variant="outline" disabled={ocupado} onClick={alPulsar}>
        {texto}
      </Button>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-borde" />
        <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{separador}</span>
        <span className="h-px flex-1 bg-borde" />
      </div>
    </>
  );
}
