import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import { CambiarClave } from '@/pantallas/cambiar-clave';
import { EditarPerfil } from '@/pantallas/editar-perfil';
import { ElegirBarberia } from '@/pantallas/elegir-barberia';
import { IniciarSesion } from '@/pantallas/iniciar-sesion';
import { Inicio } from '@/pantallas/inicio';
import { Registro } from '@/pantallas/registro';
import { RegistrarBarberia } from '@/pantallas/registrar-barberia';
import { SinAcceso } from '@/pantallas/sin-acceso';
import {
  ConBarberiaActiva,
  ConSesion,
  SoloPropietario,
  SoloSinPropietario,
  SoloSinSesion,
} from '@/sesion/guardias';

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
    Component: ConSesion,
    children: [{ path: '/registrar-barberia', Component: RegistrarBarberia }],
  },
  {
    Component: SoloPropietario,
    children: [
      { path: '/elegir-barberia', Component: ElegirBarberia },
      { path: '/perfil/editar', Component: EditarPerfil },
      { path: '/perfil/clave', Component: CambiarClave },
      {
        Component: ConBarberiaActiva,
        children: [{ path: '/', Component: Inicio }],
      },
    ],
  },
  { path: '*', element: createElement(Navigate, { to: '/', replace: true }) },
];
