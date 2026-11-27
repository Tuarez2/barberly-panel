import type { RouteObject } from 'react-router';

import { Bienvenida } from '@/pantallas/bienvenida';

// Rutas del panel (api/docs/pantallas.md, seccion Propietario).
export const rutas: RouteObject[] = [{ path: '/', Component: Bienvenida }];
