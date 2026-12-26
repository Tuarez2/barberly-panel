// Pantalla de error propia para ErrorBoundary de React Router (D-156): reemplaza la pantalla
// técnica en inglés ante un fallo inesperado tanto en el panel como en las páginas de acceso.
// Nunca muestra trazas ni detalles técnicos.
import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/componentes/ui/button';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.errorRuta;

interface Props {
  dentroDeMarco?: boolean;
  alReintentar?: () => void;
}

export function ErrorRuta({ dentroDeMarco = false, alReintentar }: Props) {
  function reintentar() {
    if (alReintentar) {
      alReintentar();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  return (
    <div
      role="alert"
      data-testid="pantalla-error-ruta"
      className={cn(
        'flex w-full items-center justify-center px-5 py-12',
        dentroDeMarco ? 'min-h-[60vh]' : 'min-h-dvh bg-fondo',
      )}
    >
      <div className="grid w-full max-w-md justify-items-center gap-5 rounded-tarjeta border border-borde bg-superficie px-6 py-8 text-center">
        {!dentroDeMarco ? <WordmarkBarlis className="h-7" etiqueta={textos.marca.nombre} /> : null}
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-total border border-borde bg-fondo text-aviso"
        >
          <AlertTriangle strokeWidth={1.75} className="size-6" />
        </span>
        <div className="grid gap-1.5">
          <h1 className={cn(tipografia.titulo, 'text-tinta')}>{t.titulo}</h1>
          <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{t.descripcion}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={reintentar}>
            {t.reintentar}
          </Button>
          <Button asChild variant="outline">
            <Link to="/resumen">{t.irAlResumen}</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ErrorRutaPanel() {
  return <ErrorRuta dentroDeMarco />;
}
