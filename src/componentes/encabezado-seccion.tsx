// Encabezado persistente de secciones con pestañas (D-155, T10.356): mantiene montada la barra de
// pestañas entre páginas hermanas, ofrece un único <h1> (sección visible + pestaña para lectores),
// un slot de portal en estado (useState callback ref) para las acciones de Pagina y la campana.
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation } from 'react-router';

import { BarraPestanas, type ContadorPestana } from '@/componentes/barra-pestanas';
import { BotonCampana } from '@/componentes/boton-campana';
import type { PestanaSeccion, SeccionPanel } from '@/navegacion/secciones-panel';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

export interface ValorContextoSeccion {
  contenedorAcciones: HTMLDivElement | null;
}

const ContextoSeccion = createContext<ValorContextoSeccion | null>(null);

export function useContextoSeccion(): ValorContextoSeccion | null {
  return useContext(ContextoSeccion);
}

interface Props {
  seccion: SeccionPanel;
  pestanaActiva: PestanaSeccion;
  mostrarCampana: boolean;
  notificacionesNoLeidas: number;
  contadores?: Partial<Record<string, ContadorPestana>>;
  children: ReactNode;
}

export function EncabezadoSeccion({
  seccion,
  pestanaActiva,
  mostrarCampana,
  notificacionesNoLeidas,
  contadores,
  children,
}: Props) {
  const [contenedorAcciones, setContenedorAcciones] = useState<HTMLDivElement | null>(null);
  const { pathname, search, hash } = useLocation();
  const pestanaPrevia = useRef(pestanaActiva.id);

  // Al cambiar de pestaña sin #hash, la página nueva empieza arriba sin perder el foco en la pestaña.
  useEffect(() => {
    if (pestanaPrevia.current === pestanaActiva.id) return;
    pestanaPrevia.current = pestanaActiva.id;
    if (hash) return;
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      } catch {
        // jsdom no implementa scrollTo con opciones.
      }
    }
  }, [pestanaActiva.id, pathname, hash]);

  const contexto = useMemo(() => ({ contenedorAcciones }), [contenedorAcciones]);

  return (
    <div className="mx-auto grid w-full min-w-0 max-w-7xl gap-6">
      <header className="grid min-w-0 gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className={cn(tipografia.tituloGrande, 'min-w-0 wrap-anywhere text-tinta')}>
            {seccion.titulo}
            <span className="sr-only">: {pestanaActiva.etiqueta}</span>
          </h1>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div ref={setContenedorAcciones} className="contents" />
            {mostrarCampana ? <BotonCampana noLeidas={notificacionesNoLeidas} /> : null}
          </div>
        </div>
        <BarraPestanas
          etiquetaNav={textos.panel.pestanasDe(seccion.titulo)}
          pestanas={seccion.pestanas}
          activaId={pestanaActiva.id}
          search={search}
          contadores={contadores}
        />
      </header>
      <ContextoSeccion.Provider value={contexto}>{children}</ContextoSeccion.Provider>
    </div>
  );
}
