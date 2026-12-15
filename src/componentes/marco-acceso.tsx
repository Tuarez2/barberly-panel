// Marco de las pantallas de acceso del panel (inicio de sesion, registro, sin acceso): el wordmark
// Barlis con el corte sobre el fondo y el contenido en una tarjeta (identidad-visual.md §4, §6 y §10).
// En iniciar sesion usa diseño dividido con el formulario a la izquierda y la foto WebP en la mitad
// derecha en escritorio, ocultándola en pantallas angostas (E4B.P T8.62/T8.67).
import type { ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/componentes/ui/card';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface Props {
  titulo: string;
  subtitulo?: string;
  dividido?: boolean;
  contexto?: string | null;
  children: ReactNode;
}

export function MarcoAcceso({
  titulo,
  subtitulo,
  dividido = false,
  contexto = textos.marca.etiqueta,
  children,
}: Props) {
  const formulario = (
    <div className="w-full max-w-md">
      <header className="mb-6 px-2">
        {contexto ? (
          <p className={cn(tipografia.etiqueta, 'mb-2 text-acento-texto')}>{contexto}</p>
        ) : null}
        <div>
          <WordmarkBarlis className="h-9" etiqueta={textos.marca.nombre} />
        </div>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>
            <h1>{titulo}</h1>
          </CardTitle>
          {subtitulo ? <CardDescription>{subtitulo}</CardDescription> : null}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );

  if (dividido) {
    return (
      <main className="grid min-h-dvh bg-fondo lg:grid-cols-2">
        <div className="flex items-center justify-center px-4 py-10 sm:px-8">{formulario}</div>
        <div className="portada-acceso relative overflow-hidden bg-velo" aria-hidden="true">
          <img
            src={`${import.meta.env.BASE_URL}foto-portada.webp`}
            fetchPriority="high"
            alt=""
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-velo/75 via-velo/25 to-transparent" />
          <div className="absolute inset-x-10 bottom-10">
            <WordmarkBarlis className="h-11 text-sobre-primario" etiqueta="" />
            <p className={cn(tipografia.cuerpo, 'mt-2 max-w-sm text-sobre-primario/90')}>
              {textos.inicioSesion.subtitulo}
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-fondo px-4 py-10">
      {formulario}
    </main>
  );
}
