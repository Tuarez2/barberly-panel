// Marco de las pantallas de acceso del panel (inicio de sesion, registro, sin acceso): el wordmark
// Barlis con el corte sobre el fondo y el contenido en una tarjeta (identidad-visual.md §4, §6 y §10).
// En iniciar sesion y crear cuenta usa diseño dividido (D-147, T10.327): formulario a la izquierda y
// foto a la derecha desde 1024 px; por debajo, franja superior sin texto y contenido opcional bajo
// el formulario. Las demas pantallas conservan el marco simple intacto.
import type { ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/componentes/ui/card';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface Props {
  titulo: ReactNode;
  subtitulo?: string;
  dividido?: boolean;
  contexto?: string | null;
  contenidoPortada?: ReactNode;
  contenidoBajoFormulario?: ReactNode;
  children: ReactNode;
}

export function MarcoAcceso({
  titulo,
  subtitulo,
  dividido = false,
  contexto = textos.marca.etiqueta,
  contenidoPortada,
  contenidoBajoFormulario,
  children,
}: Props) {
  const formulario = (
    <div className="w-full max-w-md min-w-0">
      <header className="mb-6 px-2">
        {contexto ? (
          <p className={cn(tipografia.etiqueta, 'mb-2 text-acento-texto')}>{contexto}</p>
        ) : null}
        <div>
          <WordmarkBarlis className="h-9" etiqueta={textos.marca.nombre} />
        </div>
      </header>
      <Card className={cn(dividido && 'acceso-entrada-tarjeta border-borde-secundario')}>
        <CardHeader>
          <CardTitle>
            <h1>{titulo}</h1>
          </CardTitle>
          {subtitulo ? <CardDescription>{subtitulo}</CardDescription> : null}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
      {dividido && contenidoBajoFormulario ? (
        <div className="acceso-bajo-formulario mt-6">{contenidoBajoFormulario}</div>
      ) : null}
    </div>
  );

  if (dividido) {
    return (
      <main className="grid min-h-dvh overflow-x-clip bg-fondo lg:grid-cols-2">
        <div className="order-2 flex min-w-0 items-center justify-center px-4 py-8 sm:px-8 lg:order-1 lg:py-10">
          {formulario}
        </div>
        <div className="portada-acceso acceso-entrada-foto relative order-1 overflow-hidden bg-velo lg:order-2">
          <img
            src={`${import.meta.env.BASE_URL}foto-portada.webp`}
            fetchPriority="high"
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-velo/90 via-velo/65 to-velo/20"
          />
          {contenidoPortada ? (
            <div className="portada-acceso-texto relative z-10 mt-auto p-10 text-sobre-primario">
              {contenidoPortada}
            </div>
          ) : null}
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
