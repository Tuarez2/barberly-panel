// Guardado claro (PNL-01, Principio de UI 3): barra fija inferior mientras haya cambios, y salida
// protegida: useBlocker para la navegación interna (con confirmación) y beforeunload para recargar
// o cerrar la pestaña. Todos los textos llegan por props.
import { useEffect, useSyncExternalStore } from 'react';
import { useBlocker, type Blocker } from 'react-router';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/componentes/ui/alert-dialog';
import { Button } from '@/componentes/ui/button';
import { useEstadoMenuPlegado } from '@/navegacion/estado-menu';
import { cn } from '@/utilidades/cn';
import { useModoMenu } from '@/utilidades/usar-modo-menu';

// Cuantos formularios tienen cambios sin guardar: lo consulta el conmutador de barbería, que
// cambia el contexto sin navegar y useBlocker no lo ve.
let pendientes = 0;
const oyentes = new Set<() => void>();
function ajustarPendientes(delta: number) {
  pendientes += delta;
  oyentes.forEach((oyente) => oyente());
}
export function useHayCambiosPendientes(): boolean {
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    () => pendientes > 0,
  );
}

/** Requiere un enrutador de datos (createBrowserRouter / createMemoryRouter). */
export function useCambiosSinGuardar(hayCambios: boolean): Blocker {
  const bloqueador = useBlocker(hayCambios);

  useEffect(() => {
    if (!hayCambios) return;
    ajustarPendientes(1);
    return () => ajustarPendientes(-1);
  }, [hayCambios]);

  useEffect(() => {
    if (!hayCambios) return;
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [hayCambios]);

  return bloqueador;
}

type PropsConfirmar = {
  bloqueador: Blocker;
  titulo: string;
  descripcion: string;
  /** Botón seguro: se queda en la página. */
  textoQuedarse: string;
  /** Botón rojo: sale y pierde los cambios. */
  textoSalir: string;
};

export function ConfirmarSalida({
  bloqueador,
  titulo,
  descripcion,
  textoQuedarse,
  textoSalir,
}: PropsConfirmar) {
  return (
    <AlertDialog
      open={bloqueador.state === 'blocked'}
      onOpenChange={(abierto) => {
        if (!abierto && bloqueador.state === 'blocked') bloqueador.reset();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{titulo}</AlertDialogTitle>
          <AlertDialogDescription>{descripcion}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{textoQuedarse}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (bloqueador.state === 'blocked') bloqueador.proceed();
            }}
          >
            {textoSalir}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type PropsBarra = {
  hayCambios: boolean;
  texto: string;
  textoDescartar: string;
  textoGuardar: string;
  textoGuardando?: string;
  alDescartar: () => void;
  alGuardar: () => void;
  guardando?: boolean;
  /** Bloquea Guardar (por ejemplo, con errores de validación visibles). */
  guardarDeshabilitado?: boolean;
};

export function BarraCambios({
  hayCambios,
  texto,
  textoDescartar,
  textoGuardar,
  textoGuardando,
  alDescartar,
  alGuardar,
  guardando = false,
  guardarDeshabilitado = false,
}: PropsBarra) {
  const modoMenu = useModoMenu();
  const menuPlegado = useEstadoMenuPlegado();
  if (!hayCambios) return null;

  const desplazadoPlegado = modoMenu === 'completo' && menuPlegado;

  return (
    <div
      role="region"
      aria-label={texto}
      className={cn(
        'barra-cambios-panel fixed inset-x-0 bottom-0 z-40 flex flex-wrap items-center justify-between gap-3 border-t border-borde bg-superficie px-5 py-3 md:left-16 md:px-8',
        desplazadoPlegado ? 'lg:left-16' : 'lg:left-60',
      )}
    >
      <p className="cuerpo-fuerte text-tinta">{texto}</p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" onClick={alDescartar} disabled={guardando}>
          {textoDescartar}
        </Button>
        <Button
          type="button"
          onClick={alGuardar}
          disabled={guardando || guardarDeshabilitado}
          aria-busy={guardando || undefined}
        >
          {guardando && textoGuardando ? textoGuardando : textoGuardar}
        </Button>
      </div>
    </div>
  );
}
