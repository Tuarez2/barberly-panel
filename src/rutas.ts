import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import { MarcoPanel } from '@/componentes/marco-panel';
import { AceptarTerminos } from '@/pantallas/aceptar-terminos';
import { CompletarPerfil } from '@/pantallas/completar-perfil';
import { EditarPerfil } from '@/pantallas/editar-perfil';
import { ElegirBarberia } from '@/pantallas/elegir-barberia';
import { Gestion } from '@/pantallas/gestion';
import { GestionDatos } from '@/pantallas/gestion-datos';
import { GestionHorarioDia } from '@/pantallas/gestion-horario-dia';
import { GestionHorarios } from '@/pantallas/gestion-horarios';
import { GestionPersonal } from '@/pantallas/gestion-personal';
import { GestionPersonalDetalle } from '@/pantallas/gestion-personal-detalle';
import { GestionPersonalHorarioDia } from '@/pantallas/gestion-personal-horario-dia';
import { GestionPersonalInvitar } from '@/pantallas/gestion-personal-invitar';
import { GestionResenas } from '@/pantallas/gestion-resenas';
import { GestionServicioEditar } from '@/pantallas/gestion-servicio-editar';
import { GestionServicioNuevo } from '@/pantallas/gestion-servicio-nuevo';
import { GestionServicios } from '@/pantallas/gestion-servicios';
import { IniciarSesion } from '@/pantallas/iniciar-sesion';
import { Inicio } from '@/pantallas/inicio';
import { EliminarCuenta, Privacidad, Terminos } from '@/pantallas/paginas-legales';
import { RecuperarClave } from '@/pantallas/recuperar-clave';
import { Registro } from '@/pantallas/registro';
import { RegistrarBarberia } from '@/pantallas/registrar-barberia';
import { SinAcceso } from '@/pantallas/sin-acceso';
import { VerificarCorreo } from '@/pantallas/verificar-correo';
import {
  ConBarberiaActiva,
  ConSesion,
  RUTA_ACEPTAR_TERMINOS,
  RUTA_COMPLETAR_PERFIL,
  SoloPerfilIncompleto,
  SoloPropietario,
  SoloSinPropietario,
  SoloSinSesion,
  SoloTerminosPendientes,
} from '@/sesion/guardias';
import { RUTA_VERIFICAR_CORREO } from '@/sesion/acceso-firebase';

// Rutas del panel (api/docs/pantallas.md, seccion Propietario; acceso con Firebase, D-40; paginas
// legales publicas sin sesion y aceptar-terminos, D-53). Van dentro de ProveedorSesion.
export const rutas: RouteObject[] = [
  { path: '/terminos', Component: Terminos },
  { path: '/privacidad', Component: Privacidad },
  { path: '/eliminar-cuenta', Component: EliminarCuenta },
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
    Component: SoloTerminosPendientes,
    children: [{ path: RUTA_ACEPTAR_TERMINOS, Component: AceptarTerminos }],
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
        children: [
          { path: '/', Component: Inicio },
          // Pantallas de administracion con el menu lateral (Hueco 6 de pantallas.md).
          {
            Component: MarcoPanel,
            children: [
              { path: '/gestion', Component: Gestion },
              { path: '/gestion/datos', Component: GestionDatos },
              { path: '/gestion/servicios', Component: GestionServicios },
              { path: '/gestion/servicios/nuevo', Component: GestionServicioNuevo },
              { path: '/gestion/servicios/:servicioId', Component: GestionServicioEditar },
              { path: '/gestion/horarios', Component: GestionHorarios },
              { path: '/gestion/horarios/:dia', Component: GestionHorarioDia },
              { path: '/gestion/personal', Component: GestionPersonal },
              { path: '/gestion/personal/invitar', Component: GestionPersonalInvitar },
              { path: '/gestion/personal/:membresiaId', Component: GestionPersonalDetalle },
              {
                path: '/gestion/personal/:membresiaId/horarios/:dia',
                Component: GestionPersonalHorarioDia,
              },
              { path: '/gestion/resenas', Component: GestionResenas },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: createElement(Navigate, { to: '/', replace: true }) },
];
