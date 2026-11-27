import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

import { almacenSesion } from '@/sesion/almacen-sesion';

afterEach(() => {
  cleanup();
  // La sesion vive en memoria del modulo y en localStorage: cada prueba empieza sin ella.
  almacenSesion.limpiar();
  localStorage.clear();
  sessionStorage.clear();
});
