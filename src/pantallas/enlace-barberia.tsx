// /b/:barberiaId (E4D.G, T10.32, D-82): página pública de enlace/QR de una barbería.
// Estricta con DERCAS: NO llama a la API ni muestra datos de la barbería sin sesión.
// Solo muestra la marca Barlis, "Abrir en la app" (barlis://barberias/:barberiaId) y Google Play.
import { AlertCircle, ExternalLink, Smartphone } from 'lucide-react';
import { useParams } from 'react-router';
import { z } from 'zod';

import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.paginaQr;
const URL_GOOGLE_PLAY_DEFECTO = 'https://play.google.com/store/apps/details?id=app.barlis';
const esquemaUuid = z.uuid();

function urlGooglePlay(): string {
  const configurada = import.meta.env.VITE_URL_GOOGLE_PLAY?.trim();
  return configurada && configurada.length > 0 ? configurada : URL_GOOGLE_PLAY_DEFECTO;
}

export function EnlaceBarberia() {
  const { barberiaId } = useParams<{ barberiaId: string }>();
  const idValido = barberiaId && esquemaUuid.safeParse(barberiaId).success ? barberiaId : null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-fondo px-4 py-10">
      <div className="mx-auto grid w-full max-w-md gap-6">
        <div className="flex justify-center">
          <WordmarkBarlis className="h-12" />
        </div>

        <Card className="py-6">
          <CardContent className="grid gap-5 text-center">
            {idValido ? (
              <>
                <div className="grid gap-2">
                  <h1 className={cn(tipografia.titulo, 'text-tinta')}>{t.titulo}</h1>
                  <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>{t.descripcion}</p>
                </div>

                <div className="grid gap-3">
                  <Button asChild size="lg" className="w-full" data-testid="boton-abrir-app">
                    <a href={`barlis://barberias/${idValido}`}>
                      <Smartphone aria-hidden="true" strokeWidth={1.75} className="size-4" />
                      {t.abrirEnApp}
                    </a>
                  </Button>

                  <Button
                    asChild
                    variant="outline"
                    size="lg"
                    className="w-full"
                    data-testid="boton-google-play"
                  >
                    <a href={urlGooglePlay()} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden="true" strokeWidth={1.75} className="size-4" />
                      {t.instalarGooglePlay}
                    </a>
                  </Button>
                </div>

                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.ayuda}</p>
              </>
            ) : (
              <div className="grid justify-items-center gap-3 py-2" role="alert">
                <AlertCircle
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="size-8 text-texto-secundario"
                />
                <h1 className={cn(tipografia.titulo, 'text-tinta')}>{t.enlaceInvalidoTitulo}</h1>
                <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
                  {t.enlaceInvalidoDescripcion}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
