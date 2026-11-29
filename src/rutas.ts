import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import { CompletarPerfil } from '@/pantallas/completar-perfil';
import { EditarPerfil } from '@/pantallas/editar-perfil';
import { ElegirBarberia } from '@/pantallas/elegir-barberia';
import { IniciarSesion } from '@/pantallas/iniciar-sesion';
import { Inicio } from '@/pantallas/inicio';
import { RecuperarClave } from '@/pantallas/recuperar-clave';
import { Registro } from '@/pantallas/registro';
import { RegistrarBarberia } from '@/pantallas/registrar-barberia';
import { SinAcceso } from '@/pantallas/sin-acceso';
import { VerificarCorreo } from '@/pantallas/verificar-correo';
import {
  ConBarberiaActiva,
  ConSesion,
  RUTA_COMPLETAR_PERFIL,
  SoloPerfilIncompleto,
  SoloPropietario,
  SoloSinPropietario,
  SoloSinSesion,
} from '@/sesion/guardias';
import { RUTA_VERIFICAR_CORREO } from '@/sesion/acceso-firebase';

// Rutas del panel (api/docs/pantallas.md, seccion Propietario; acceso con Firebase, D-40). Van
// dentro de ProveedorSesion.
export const rutas: RouteObject[] = [
  {
    Component: SoloSinSesion,
    children: [
      { path: '/iniciar-sesion', Component: IniciarSesion },
      { path: '/registro', Component: Registro },
      { path: '/recuperar-clave', Component: RecuperarClave },
      { path: RUTA_VERIFICAR_CORREO, Component: VerificarCorreo },
    ],
  },
  {
    Component: SoloPerfilIncompleto,
    children: [{ path: RUTA_COMPLETAR_PERFIL, Component: CompletarPerfil }],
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
      {
        Component: ConBarberiaActiva,
        children: [{ path: '/', Component: Inicio }],
      },
    ],
  },
  { path: '*', element: createElement(Navigate, { to: '/', replace: true }) },
];
