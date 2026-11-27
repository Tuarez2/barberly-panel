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
          <p className={cn(tipografia.tituloGrande, 'mt-1 text-tinta')}>{textos.marca.nombre}</p>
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
