// Página del panel (panel-2.md, Principios de UI 2 y 6): un h1, migas (por prop o por el `handle` de
// la ruta), acciones en la cabecera y ancho según el tipo de página.
import { Fragment, type ReactNode } from 'react';
import { Link, useMatches } from 'react-router';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/componentes/ui/breadcrumb';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

export interface Miga {
  texto: string;
  // Sin ruta es la miga actual.
  ruta?: string;
}

export interface ManejadorRuta {
  migas?: Miga[];
}

function migasDeRuta(handle: unknown): Miga[] | undefined {
  if (typeof handle !== 'object' || handle === null) return undefined;
  return (handle as ManejadorRuta).migas;
}

interface Props {
  titulo: string;
  migas?: Miga[];
  acciones?: ReactNode;
  ancho?: 'formulario' | 'ancho';
  children?: ReactNode;
}

export function Pagina({ titulo, migas, acciones, ancho = 'formulario', children }: Props) {
  const coincidencias = useMatches();
  const deRuta = [...coincidencias]
    .reverse()
    .map((coincidencia) => migasDeRuta(coincidencia.handle))
    .find(Boolean);
  const lista = migas ?? deRuta ?? [];

  return (
    <div className={cn('mx-auto grid w-full gap-6', ancho === 'ancho' ? 'max-w-7xl' : 'max-w-5xl')}>
      <header className="grid gap-2">
        {lista.length > 1 ? (
          <Breadcrumb etiqueta={textos.panel.migas}>
            <BreadcrumbList>
              {lista.map((miga, indice) => (
                <Fragment key={`${miga.texto}-${indice}`}>
                  {indice > 0 ? <BreadcrumbSeparator /> : null}
                  <BreadcrumbItem>
                    {miga.ruta && indice < lista.length - 1 ? (
                      <BreadcrumbLink asChild>
                        <Link to={miga.ruta}>{miga.texto}</Link>
                      </BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>{miga.texto}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={cn(tipografia.tituloGrande, 'min-w-0 wrap-anywhere text-tinta')}>
            {titulo}
          </h1>
          {acciones ? <div className="ml-auto flex items-center gap-2">{acciones}</div> : null}
        </div>
      </header>
      {children}
    </div>
  );
}
