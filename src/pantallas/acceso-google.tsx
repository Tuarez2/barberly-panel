// "Continuar con Google" con el logo oficial de Google y el separador hacia el formulario de
// correo (D-40, E4B.P T8.62), comunes a inicio de sesion y registro.
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { cn } from '@/utilidades/cn';

interface Props {
  texto: string;
  separador: string;
  ocupado: boolean;
  alPulsar: () => void;
}

function LogoGoogle() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[18px] shrink-0"
      data-testid="logo-google"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.02c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.27a7.2 7.2 0 0 1 0-4.54V6.62H1.29a12 12 0 0 0 0 10.76l3.99-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l3.99 3.11C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  );
}

export function AccesoGoogle({ texto, separador, ocupado, alPulsar }: Props) {
  return (
    <>
      <div className="flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-borde" />
        <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{separador}</span>
        <span className="h-px flex-1 bg-borde" />
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full border-borde-secundario"
        disabled={ocupado}
        onClick={alPulsar}
      >
        <LogoGoogle />
        {texto}
      </Button>
    </>
  );
}
