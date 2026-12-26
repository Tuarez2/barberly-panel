import { createElement } from 'react';
import { Navigate, type RouteObject } from 'react-router';

import { Redireccion } from '@/componentes/redireccion';
import { textos } from '@/textos';
import { textosRedesSociales } from '@/textos/redes-sociales';

import { ErrorRuta, ErrorRutaPanel } from '@/componentes/error-ruta';
import { MarcoPanel } from '@/componentes/marco-panel';
import { AccionCuenta } from '@/pantallas/accion-cuenta';
import { Agenda } from '@/pantallas/agenda';
import { BarberiaPropiedad } from '@/pantallas/barberia-propiedad';
import { CitaPanel } from '@/pantallas/cita-panel';
import { AceptarTerminos } from '@/pantallas/aceptar-terminos';
import { Cierres } from '@/pantallas/cierres';
import { CierresNuevo } from '@/pantallas/cierres-nuevo';
import { ClientesInactivos } from '@/pantallas/clientes-inactivos';
import { CompletarPerfil } from '@/pantallas/completar-perfil';
import { Cuenta } from '@/pantallas/cuenta';
import { Devoluciones } from '@/pantallas/devoluciones';
import { EditarPerfil } from '@/pantallas/editar-perfil';
import { EditarRedesPropietario } from '@/pantallas/editar-redes-propietario';
import { ElegirBarberia } from '@/pantallas/elegir-barberia';
import { EnlaceBarberia } from '@/pantallas/enlace-barberia';
import { EnlaceBarbero } from '@/pantallas/enlace-barbero';
import { EstadisticasPantalla } from '@/pantallas/estadisticas';
import { FichaCliente } from '@/pantallas/ficha-cliente';
import { GestionDatos } from '@/pantallas/gestion-datos';
import { Horarios } from '@/pantallas/horarios';
import { RedireccionHorarioBarbero } from '@/pantallas/horarios-redireccion';
import { GestionPersonalCitas } from '@/pantallas/gestion-personal-citas';
import { GestionPersonal } from '@/pantallas/gestion-personal';
import { GestionPersonalDetalle } from '@/pantallas/gestion-personal-detalle';
import { GestionPersonalInvitar } from '@/pantallas/gestion-personal-invitar';
import { GestionResenas } from '@/pantallas/gestion-resenas';
import { GestionServicioEditar } from '@/pantallas/gestion-servicio-editar';
import { GestionServicioNuevo } from '@/pantallas/gestion-servicio-nuevo';
import { GestionServicios } from '@/pantallas/gestion-servicios';
import { NoEncontrada } from '@/pantallas/no-encontrada';
import { Notificaciones } from '@/pantallas/notificaciones';
import { ParaBarberias } from '@/pantallas/para-barberias';
import { IniciarSesion } from '@/pantallas/iniciar-sesion';
import { Configurar } from '@/pantallas/configurar';
import { EliminarCuenta, Privacidad, Terminos } from '@/pantallas/paginas-legales';
import { RegistrarCita } from '@/pantallas/registrar-cita';
import { Reglas } from '@/pantallas/reglas';
import { Resumen } from '@/pantallas/resumen';
import { RecuperarClave } from '@/pantallas/recuperar-clave';
import { Registro } from '@/pantallas/registro';
import { RegistrarBarberia } from '@/pantallas/registrar-barberia';
import { SinAcceso } from '@/pantallas/sin-acceso';
import { Suscripcion } from '@/pantallas/suscripcion';
import { TableroTv } from '@/pantallas/tablero-tv';
import { TransferenciasRecibidas } from '@/pantallas/transferencias';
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

const m = textos.panel;

// Migas por `handle`: con mas de una, la ultima es la pagina actual (Pagina las pinta).
function migas(texto: string, ruta?: string, actual?: string) {
  return { migas: actual ? [{ texto, ruta }, { texto: actual }] : [{ texto }] };
}

// Rutas viejas /gestion/* y /perfil/editar: redirigen con `replace` y conservan los parametros.
const REDIRECCIONES: [string, string][] = [
  ['/gestion', '/configurar'],
  ['/gestion/datos', '/barberia'],
  ['/gestion/servicios', '/servicios'],
  ['/gestion/servicios/nuevo', '/servicios/nuevo'],
  ['/gestion/servicios/:servicioId', '/servicios/:servicioId'],
  ['/gestion/horarios', '/horarios'],
  ['/gestion/horarios/:dia', '/horarios'],
  ['/horarios/:dia', '/horarios'],
  ['/gestion/personal', '/equipo'],
  ['/gestion/personal/invitar', '/equipo/invitar'],
  ['/gestion/personal/:membresiaId', '/equipo/:membresiaId'],
  ['/gestion/personal/:membresiaId/horarios/:dia', '/equipo/:membresiaId/horarios/:dia'],
  ['/gestion/resenas', '/resenas'],
  ['/perfil/editar', '/perfil'],
];

// Rutas del panel (api/docs/pantallas.md, seccion Propietario; acceso con Firebase, D-40; paginas
// legales publicas sin sesion y aceptar-terminos, D-53; pantalla de error propia, D-156).
export const rutas: RouteObject[] = [
  {
    ErrorBoundary: ErrorRuta,
    children: [
      ...REDIRECCIONES.map(([path, a]): RouteObject => ({
        path,
        element: createElement(Redireccion, { a }),
      })),
      { path: '/terminos', Component: Terminos },
      { path: '/privacidad', Component: Privacidad },
      { path: '/eliminar-cuenta', Component: EliminarCuenta },
      { path: '/para-barberias', Component: ParaBarberias },
      { path: '/accion-cuenta', Component: AccionCuenta },
      { path: '/b/:barberiaId', Component: EnlaceBarberia },
      { path: '/b/:barberiaId/barbero/:perfilId', Component: EnlaceBarbero },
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
        children: [
          { path: '/registrar-barberia', Component: RegistrarBarberia },
          { path: '/transferencias', Component: TransferenciasRecibidas },
          { path: '/cuenta', Component: Cuenta },
        ],
      },
      {
        Component: SoloPropietario,
        children: [
          { path: '/elegir-barberia', Component: ElegirBarberia },
          {
            Component: ConBarberiaActiva,
            children: [
              { path: '/', element: createElement(Navigate, { to: '/resumen', replace: true }) },
              // D-82: Tablero para TV a pantalla completa, siempre oscuro, fuera de MarcoPanel.
              { path: '/tablero', Component: TableroTv },
              {
                Component: MarcoPanel,
                children: [
                  {
                    ErrorBoundary: ErrorRutaPanel,
                    children: [
                      { path: '/resumen', Component: Resumen },
                      {
                        path: '/devoluciones',
                        Component: Devoluciones,
                        handle: migas(textos.devoluciones.titulo),
                      },
                      {
                        path: '/notificaciones',
                        Component: Notificaciones,
                        handle: migas(m.notificaciones),
                      },
                      {
                        path: '/agenda',
                        Component: Agenda,
                        children: [
                          {
                            path: 'citas/:id',
                            Component: CitaPanel,
                            children: [{ path: 'reasignar' }, { path: 'cambiar-servicio' }],
                          },
                        ],
                      },
                      {
                        path: '/agenda/citas/nueva',
                        Component: RegistrarCita,
                        handle: migas(m.agenda, '/agenda', textos.agenda.registrar),
                      },
                      { path: '/configurar', Component: Configurar },
                      { path: '/barberia', Component: GestionDatos, handle: migas(m.barberia) },
                      {
                        path: '/barberia/propiedad',
                        Component: BarberiaPropiedad,
                        handle: migas(m.barberia, '/barberia', textos.propiedad.titulo),
                      },
                      {
                        path: '/servicios',
                        Component: GestionServicios,
                        handle: migas(m.servicios),
                      },
                      {
                        path: '/servicios/nuevo',
                        Component: GestionServicioNuevo,
                        handle: migas(m.servicios, '/servicios', textos.migas.nuevo),
                      },
                      {
                        path: '/servicios/:servicioId',
                        Component: GestionServicioEditar,
                        handle: migas(m.servicios, '/servicios', textos.migas.editar),
                      },
                      { path: '/horarios', Component: Horarios, handle: migas(m.horarios) },
                      {
                        path: '/horarios/cierres',
                        Component: Cierres,
                        handle: migas(m.horarios, '/horarios', textos.cierres.titulo),
                      },
                      {
                        path: '/horarios/cierres/nuevo',
                        Component: CierresNuevo,
                        handle: migas(m.horarios, '/horarios', textos.cierres.migaAgregar),
                      },
                      {
                        // D-80: editar un bloqueo (llega en el estado de la navegación desde la lista).
                        path: '/horarios/cierres/:bloqueoId/editar',
                        Component: CierresNuevo,
                        handle: migas(m.horarios, '/horarios', textos.cierres.tituloEditar),
                      },
                      { path: '/equipo', Component: GestionPersonal, handle: migas(m.equipo) },
                      {
                        path: '/equipo/invitar',
                        Component: GestionPersonalInvitar,
                        handle: migas(m.equipo, '/equipo', textos.migas.invitar),
                      },
                      {
                        path: '/equipo/:membresiaId',
                        Component: GestionPersonalDetalle,
                        handle: migas(m.equipo, '/equipo', textos.migas.detalle),
                      },
                      {
                        path: '/equipo/:membresiaId/citas',
                        Component: GestionPersonalCitas,
                        handle: migas(m.equipo, '/equipo', textos.migas.citas),
                      },
                      {
                        path: '/equipo/:membresiaId/horarios/:dia',
                        Component: RedireccionHorarioBarbero,
                      },
                      {
                        path: '/estadisticas',
                        Component: EstadisticasPantalla,
                        handle: migas(m.estadisticas),
                      },
                      { path: '/resenas', Component: GestionResenas, handle: migas(m.resenas) },
                      {
                        path: '/clientes-inactivos',
                        Component: ClientesInactivos,
                        handle: migas(m.clientesInactivos),
                      },
                      {
                        path: '/clientes/:clave',
                        Component: FichaCliente,
                        handle: migas(
                          m.clientes,
                          '/clientes-inactivos',
                          textos.fichaCliente.titulo,
                        ),
                      },
                      {
                        path: '/suscripcion',
                        Component: Suscripcion,
                        handle: migas(textos.suscripcion.titulo),
                      },
                      { path: '/reglas', Component: Reglas, handle: migas(m.reglas) },
                      { path: '/perfil', Component: EditarPerfil, handle: migas(m.perfil) },
                      {
                        path: '/perfil/redes',
                        Component: EditarRedesPropietario,
                        handle: migas(m.perfil, '/perfil', textosRedesSociales.titulo),
                      },
                      { path: '*', Component: NoEncontrada },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
];
