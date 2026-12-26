// Página del panel (panel-2.md, Principios de UI 2 y 6; D-155):
// - Fuera de sección con pestañas: pinta migas (si > 1), h1, acciones y la campana en escritorio.
// - Dentro de EncabezadoSeccion: omite el encabezado para mantener un único h1, proyecta `acciones`
//   en el slot del encabezado vía portal y alinea el contenido a la izquierda (sin mx-auto).
import { Fragment, type ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useMatches, useOutletContext } from 'react-router';

import { BotonCampana } from '@/componentes/boton-campana';
import { useContextoSeccion } from '@/componentes/encabezado-seccion';
import type { ContextoMarcoPanel } from '@/componentes/marco-panel';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/componentes/ui/breadcrumb';
import { resolverRutaPanel } from '@/navegacion/secciones-panel';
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
  subtitulo?: string;
  migas?: Miga[];
  acciones?: ReactNode;
  ancho?: 'formulario' | 'ancho';
  children?: ReactNode;
}

export function Pagina({
  titulo,
  subtitulo,
  migas,
  acciones,
  ancho = 'formulario',
  children,
}: Props) {
  const coincidencias = useMatches();
  const seccion = useContextoSeccion();
  const marco = useOutletContext<ContextoMarcoPanel | null>() ?? null;
  const { pathname, search } = useLocation();

  // Título del navegador en páginas hijas (las principales lo fijan desde secciones-panel.ts).
  useEffect(() => {
    const resolucion = resolverRutaPanel(pathname, search);
    if (resolucion.tituloDocumento !== null) return;
    if (titulo) {
      document.title = textos.panel.tituloDocumento(titulo);
    }
  }, [pathname, search, titulo]);

  if (seccion) {
    return (
      <>
        {acciones && seccion.contenedorAcciones
          ? createPortal(acciones, seccion.contenedorAcciones)
          : null}
        <div className={cn('grid w-full min-w-0 gap-6', ancho === 'formulario' && 'max-w-5xl')}>
          {children}
        </div>
      </>
    );
  }

  const deRuta = [...coincidencias]
    .reverse()
    .map((coincidencia) => migasDeRuta(coincidencia.handle))
    .find(Boolean);
  const lista = migas ?? deRuta ?? [];
  const mostrarCampana = Boolean(marco?.mostrarCampanaEnEncabezado);

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl">
      <div className={cn('grid w-full min-w-0 gap-6', ancho === 'formulario' && 'max-w-5xl')}>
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
            <div className="grid min-w-0 gap-0.5">
              <h1 className={cn(tipografia.tituloGrande, 'min-w-0 wrap-anywhere text-tinta')}>
                {titulo}
              </h1>
              {subtitulo ? (
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{subtitulo}</p>
              ) : null}
            </div>
            {acciones || mostrarCampana ? (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                {acciones}
                {mostrarCampana ? (
                  <BotonCampana noLeidas={marco?.notificacionesNoLeidas ?? 0} />
                ) : null}
              </div>
            ) : null}
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
