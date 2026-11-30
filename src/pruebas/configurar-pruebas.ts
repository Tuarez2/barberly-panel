import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import { firebaseFalso } from '@/pruebas/firebase-falso';
import { almacenSesion } from '@/sesion/almacen-sesion';

// D-40: ninguna prueba habla con Firebase; todas usan el falso.
vi.mock('firebase/app', () => import('@/pruebas/firebase-falso'));
vi.mock('firebase/auth', () => import('@/pruebas/firebase-falso'));

afterEach(() => {
  cleanup();
  // La sesion vive en memoria del modulo y en localStorage: cada prueba empieza sin ella.
  almacenSesion.limpiar();
  localStorage.clear();
  sessionStorage.clear();
  firebaseFalso.reiniciar();
});
