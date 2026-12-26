// Estado del menú plegado en escritorio (D-155, T10.357): lectura síncrona sin salto al recargar,
// sincronización con data-menu-plegado en <html> (para barra-cambios) y limpieza de claves viejas.
import { useSyncExternalStore } from 'react';

export const CLAVE_MENU_PLEGADO = 'barberly.menu.plegado';
export const VALOR_MENU_PLEGADO = 'plegado';
export const VALOR_MENU_ABIERTO = 'abierto';
const CLAVES_MENUS_ANTERIORES = ['barberly.menu.negocio', 'barberly.menu.configuracion'] as const;

let plegadoActual = false;
const oyentes = new Set<() => void>();

function notificar() {
  oyentes.forEach((oyente) => oyente());
}

export function leerMenuPlegadoAlmacen(): boolean {
  try {
    return localStorage.getItem(CLAVE_MENU_PLEGADO) === VALOR_MENU_PLEGADO;
  } catch {
    return typeof document !== 'undefined' && document.documentElement.dataset.menuPlegado === '1';
  }
}

export function sincronizarAtributoMenuPlegado(plegado: boolean): void {
  if (typeof document === 'undefined') return;
  if (plegado) document.documentElement.dataset.menuPlegado = '1';
  else document.documentElement.removeAttribute('data-menu-plegado');
}

export function limpiarClavesMenuAnteriores(): void {
  for (const clave of CLAVES_MENUS_ANTERIORES) {
    try {
      localStorage.removeItem(clave);
    } catch {
      // Con almacenamiento bloqueado no hace falta limpiar.
    }
  }
}

export function establecerMenuPlegado(plegado: boolean, persistir = true): void {
  plegadoActual = plegado;
  sincronizarAtributoMenuPlegado(plegado);
  if (persistir) {
    try {
      localStorage.setItem(CLAVE_MENU_PLEGADO, plegado ? VALOR_MENU_PLEGADO : VALOR_MENU_ABIERTO);
    } catch {
      // El menú sigue funcionando en memoria con el almacenamiento bloqueado.
    }
  }
  notificar();
}

export function useEstadoMenuPlegado(): boolean {
  return useSyncExternalStore(
    (oyente) => {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    () => plegadoActual,
    () => false,
  );
}
