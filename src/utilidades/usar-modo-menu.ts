// Modo del menú según el ancho (panel-2.md): completo desde lg, solo íconos de md a lg y hoja
// lateral en móvil. Sin matchMedia (jsdom) se asume escritorio.
import { useSyncExternalStore } from 'react';

export type ModoMenu = 'completo' | 'iconos' | 'movil';

const LG = '(min-width: 1024px)';
const MD = '(min-width: 768px)';

function suscribir(aviso: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const listas = [window.matchMedia(LG), window.matchMedia(MD)];
  listas.forEach((lista) => lista.addEventListener('change', aviso));
  return () => listas.forEach((lista) => lista.removeEventListener('change', aviso));
}

function leer(): ModoMenu {
  if (typeof window.matchMedia !== 'function') return 'completo';
  if (window.matchMedia(LG).matches) return 'completo';
  return window.matchMedia(MD).matches ? 'iconos' : 'movil';
}

export function useModoMenu(): ModoMenu {
  return useSyncExternalStore(suscribir, leer, () => 'completo');
}
