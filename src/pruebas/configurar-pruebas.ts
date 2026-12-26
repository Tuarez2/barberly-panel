import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { toast } from 'sonner';

import { firebaseFalso } from '@/pruebas/firebase-falso';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { reiniciarEstadoInactividad } from '@/sesion/inactividad';
import { reiniciarEstadoVerificacionPruebas } from '@/sesion/verificacion-correo';

// D-40: ninguna prueba habla con Firebase; todas usan el falso.
vi.mock('firebase/app', () => import('@/pruebas/firebase-falso'));
vi.mock('firebase/auth', () => import('@/pruebas/firebase-falso'));

// ADM-01 (D-58): jsdom no dibuja mapas; el selector de ubicacion usa el falso.
// jsdom no trae ResizeObserver y el Switch de radix lo usa dentro de un <form>.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock('leaflet', () => import('@/pruebas/mapa-falso'));

afterEach(() => {
  if (typeof document !== 'undefined') {
    cleanup();
  }
  // sonner guarda los avisos en un estado global: sin esto se filtran a la prueba siguiente.
  toast.dismiss();
  // La sesion vive en memoria del modulo y en localStorage: cada prueba empieza sin ella.
  almacenSesion.limpiar();
  almacenSesion.limpiarCierrePendiente();
  reiniciarEstadoInactividad();
  reiniciarEstadoVerificacionPruebas();
  if (typeof localStorage !== 'undefined' && typeof localStorage.clear === 'function') {
    localStorage.clear();
  }
  if (typeof sessionStorage !== 'undefined' && typeof sessionStorage.clear === 'function') {
    sessionStorage.clear();
  }
  firebaseFalso.reiniciar();
});
