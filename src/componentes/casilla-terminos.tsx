// Casilla obligatoria de Terminos de uso y Politica de privacidad (D-53, RN-CTA-A).
import { useId } from 'react';
import { Link } from 'react-router';

import { Casilla } from '@/componentes/ui/casilla';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface Props {
  marcado: boolean;
  alCambiar: (marcado: boolean) => void;
  error?: string;
  deshabilitado?: boolean;
}

export function CasillaTerminos({ marcado, alCambiar, error, deshabilitado }: Props) {
  const id = useId();
  const idError = `${id}-error`;
  const t = textos.terminos;

  return (
    <div className="grid gap-1.5">
      <label
        htmlFor={id}
        className={cn(
          tipografia.textoChico,
          'flex cursor-pointer items-start gap-2.5 text-texto-secundario',
        )}
      >
        <Casilla
          id={id}
          checked={marcado}
          disabled={deshabilitado}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? idError : undefined}
          onChange={(evento) => alCambiar(evento.target.checked)}
          className="mt-0.5"
          claseEntrada="border-texto-secundario checked:border-tinta aria-invalid:border-error"
        />
        <span>
          {t.prefijo}
          <Link
            to="/terminos"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-tinta underline underline-offset-2"
          >
            {t.enlaceTerminos}
          </Link>
          {t.conjuncion}
          <Link
            to="/privacidad"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-tinta underline underline-offset-2"
          >
            {t.enlacePrivacidad}
          </Link>
        </span>
      </label>
      {error ? (
        <p id={idError} role="alert" className={cn(tipografia.textoChico, 'text-error')}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
