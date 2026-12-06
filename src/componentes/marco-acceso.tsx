// Marco de las pantallas de acceso del panel (inicio de sesion, registro, sin acceso): la marca sobre
// el fondo y el contenido en una tarjeta (identidad-visual.md §4 y §10).
import type { ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface Props {
  titulo: string;
  subtitulo?: string;
  children: ReactNode;
}

export function MarcoAcceso({ titulo, subtitulo, children }: Props) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-fondo px-4 py-10">
      <div className="w-full max-w-md">
        <header className="mb-6 px-2">
          <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>{textos.marca.etiqueta}</p>
          <div className="mt-1 flex items-center gap-2.5">
            <img
              src="/icono-web-192.png"
              alt=""
              aria-hidden="true"
              width={32}
              height={32}
              className="size-8 shrink-0 rounded-chico"
            />
            <p className={cn(tipografia.tituloGrande, 'text-tinta')}>{textos.marca.nombre}</p>
          </div>
          <div aria-hidden="true" className="mt-3 h-px w-12 bg-acento" />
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
    </main>
  );
}
