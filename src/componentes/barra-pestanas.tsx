// Barra de pestañas de sección (D-155, T10.356): enlaces dentro de <nav> con aria-current="page"
// (nunca role="tablist"), subrayado deslizante en duracionBase con curvaSalida, desplazamiento solo
// horizontal en pantallas estrechas (360 px) e indicador visual cuando hay más pestañas.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import { destinoPestana, type PestanaSeccion } from '@/navegacion/secciones-panel';
import { etiquetaContadorNotificaciones } from '@/pantallas/notificaciones-utilidades';
import { cn } from '@/utilidades/cn';

export interface ContadorPestana {
  cantidad: number;
  etiqueta: string;
}

interface Props {
  etiquetaNav: string;
  pestanas: readonly PestanaSeccion[];
  activaId: string;
  search: string;
  contadores?: Partial<Record<string, ContadorPestana>>;
}

interface MedidaIndicador {
  izquierda: number;
  ancho: number;
}

function prefiereReducirMovimiento(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function BarraPestanas({ etiquetaNav, pestanas, activaId, search, contadores }: Props) {
  const refContenedor = useRef<HTMLDivElement | null>(null);
  const refsEnlaces = useRef<Record<string, HTMLAnchorElement | null>>({});
  const yaMedido = useRef(false);
  const [indicador, setIndicador] = useState<MedidaIndicador>({ izquierda: 0, ancho: 0 });
  const [animar, setAnimar] = useState(false);
  const [desborde, setDesborde] = useState({ izquierda: false, derecha: false });

  const actualizarDesborde = useCallback(() => {
    const contenedor = refContenedor.current;
    if (!contenedor) return;
    const maximo = Math.max(0, contenedor.scrollWidth - contenedor.clientWidth);
    const izq = contenedor.scrollLeft > 2;
    const der = maximo > 2 && contenedor.scrollLeft < maximo - 2;
    setDesborde((actual) =>
      actual.izquierda === izq && actual.derecha === der
        ? actual
        : { izquierda: izq, derecha: der },
    );
  }, []);

  const recalcularIndicador = useCallback(() => {
    const enlace = refsEnlaces.current[activaId];
    if (!enlace) return;
    const izquierda = enlace.offsetLeft;
    const ancho = enlace.offsetWidth;
    setIndicador((actual) =>
      actual.izquierda === izquierda && actual.ancho === ancho ? actual : { izquierda, ancho },
    );
    if (ancho > 0 && !yaMedido.current) {
      yaMedido.current = true;
      // Habilita la transición solo después del primer pintado para evitar salto inicial.
      requestAnimationFrame(() => setAnimar(true));
    }
    actualizarDesborde();
  }, [activaId, actualizarDesborde]);

  const revelarActivaHorizontal = useCallback(() => {
    const contenedor = refContenedor.current;
    const enlace = refsEnlaces.current[activaId];
    if (!contenedor || !enlace || contenedor.clientWidth <= 0) return;
    const bordeIzq = enlace.offsetLeft;
    const bordeDer = bordeIzq + enlace.offsetWidth;
    const visibleIzq = contenedor.scrollLeft;
    const visibleDer = visibleIzq + contenedor.clientWidth;
    let destino: number | null = null;
    if (bordeIzq < visibleIzq) {
      destino = Math.max(0, bordeIzq - 12);
    } else if (bordeDer > visibleDer) {
      destino = Math.max(0, bordeDer - contenedor.clientWidth + 12);
    }
    if (destino === null) return;
    const comportamiento: ScrollBehavior = prefiereReducirMovimiento() ? 'auto' : 'smooth';
    if (typeof contenedor.scrollTo === 'function') {
      contenedor.scrollTo({ left: destino, behavior: comportamiento });
    } else {
      contenedor.scrollLeft = destino;
    }
  }, [activaId]);

  const firmaContadores = pestanas
    .map((p) => `${p.id}:${contadores?.[p.id]?.cantidad ?? 0}`)
    .join('|');

  useLayoutEffect(() => {
    recalcularIndicador();
    revelarActivaHorizontal();
  }, [recalcularIndicador, revelarActivaHorizontal, firmaContadores]);

  useEffect(() => {
    const contenedor = refContenedor.current;
    const enlace = refsEnlaces.current[activaId];
    let observador: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observador = new ResizeObserver(() => recalcularIndicador());
      if (contenedor) observador.observe(contenedor);
      if (enlace) observador.observe(enlace);
    }
    window.addEventListener('resize', recalcularIndicador);
    let cancelado = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelado) recalcularIndicador();
      });
    }
    return () => {
      cancelado = true;
      observador?.disconnect();
      window.removeEventListener('resize', recalcularIndicador);
    };
  }, [activaId, recalcularIndicador]);

  const usarRespaldoBorde = indicador.ancho === 0;

  return (
    <div className="relative min-w-0 max-w-full border-b border-borde">
      {desborde.izquierda ? (
        <span
          aria-hidden="true"
          data-testid="pestanas-desvanece-izquierda"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-fondo to-transparent"
        />
      ) : null}
      {desborde.derecha ? (
        <span
          aria-hidden="true"
          data-testid="pestanas-desvanece-derecha"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-fondo to-transparent"
        />
      ) : null}
      <nav aria-label={etiquetaNav} className="min-w-0">
        <div
          ref={refContenedor}
          onScroll={actualizarDesborde}
          data-testid="barra-pestanas-scroll"
          className="barra-pestanas-scroll relative flex min-w-0 items-center gap-1 overflow-x-auto overflow-y-hidden"
        >
          {pestanas.map((pestana) => {
            const activa = pestana.id === activaId;
            const contador = contadores?.[pestana.id];
            const mostrarContador = Boolean(contador && contador.cantidad > 0);
            return (
              <Link
                key={pestana.id}
                ref={(nodo) => {
                  refsEnlaces.current[pestana.id] = nodo;
                }}
                to={destinoPestana(pestana, search)}
                aria-current={activa ? 'page' : undefined}
                className={cn(
                  'cuerpo-fuerte relative inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-t-chico border-b-2 border-transparent px-4 whitespace-nowrap text-texto-secundario transition-colors duration-(--duracion-rapida) ease-(--curva-salida) outline-none hover:text-tinta focus-visible:ring-2 focus-visible:ring-tinta focus-visible:ring-inset',
                  activa && 'text-tinta',
                  activa && usarRespaldoBorde && 'border-primario',
                )}
              >
                <span>{pestana.etiqueta}</span>
                {mostrarContador && contador ? (
                  <>
                    <span className="sr-only">, {contador.etiqueta}</span>
                    <span
                      aria-hidden="true"
                      className="inline-flex min-w-5 items-center justify-center rounded-total bg-acento px-1.5 text-xs font-semibold text-velo"
                    >
                      {etiquetaContadorNotificaciones(contador.cantidad)}
                    </span>
                  </>
                ) : null}
              </Link>
            );
          })}
          {!usarRespaldoBorde ? (
            <span
              aria-hidden="true"
              data-testid="subrayado-pestana"
              className={cn(
                'sin-transicion-reducida pointer-events-none absolute bottom-0 left-0 h-0.5 bg-primario',
                animar &&
                  'transition-[transform,width] duration-(--duracion-base) ease-(--curva-salida)',
              )}
              style={{
                width: `${indicador.ancho}px`,
                transform: `translateX(${indicador.izquierda}px)`,
              }}
            />
          ) : null}
        </div>
      </nav>
    </div>
  );
}
