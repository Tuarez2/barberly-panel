import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import { IniciarSesion } from '@/pantallas/iniciar-sesion';
import { Inicio } from '@/pantallas/inicio';
import { Registro } from '@/pantallas/registro';
import { SinAcceso } from '@/pantallas/sin-acceso';
import { SoloPropietario, SoloSinPropietario, SoloSinSesion } from '@/sesion/guardias';

// Rutas del panel (api/docs/pantallas.md, seccion Propietario). Van dentro de ProveedorSesion.
export const rutas: RouteObject[] = [
  {
    Component: SoloSinSesion,
    children: [
      { path: '/iniciar-sesion', Component: IniciarSesion },
      { path: '/registro', Component: Registro },
    ],
  },
  {
    Component: SoloSinPropietario,
    children: [{ path: '/sin-acceso', Component: SinAcceso }],
  },
  {
    Component: SoloPropietario,
    children: [{ path: '/', Component: Inicio }],
  },
  { path: '*', element: createElement(Navigate, { to: '/', replace: true }) },
];
