// Proteccion de rutas del panel (HU-AUT-02, AUT-08, D-10, D-40, D-147): sin sesion → /iniciar-sesion
// (con estado interno si la sesion se perdio sola); con el perfil incompleto (sin telefono) →
// /completar-perfil; sin membresia PROPIETARIO → /sin-acceso; con PROPIETARIO → la administracion.
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import { EstadoCarga } from '@/pantallas/estado-carga';
import { EstadoError } from '@/pantallas/estado-error';

import { useBarberiaActiva } from './barberia-activa';
import { crearEstadoSesionCerrada, leerEstadoAcceso } from './estado-acceso';
import { useSesion } from './proveedor-sesion';

type Acceso =
  | 'cargando'
  | 'error'
  | 'sin-sesion'
  | 'perfil-incompleto'
  | 'terminos-pendientes'
  | 'propietario'
  | 'sin-propietario';

export const RUTA_COMPLETAR_PERFIL = '/completar-perfil';
export const RUTA_ACEPTAR_TERMINOS = '/aceptar-terminos';

function useAcceso(): { acceso: Acceso; error: unknown; reintentar: () => void } {
  const { estado, errorInicio, perfil, errorPerfil, esPropietario, reintentar } = useSesion();
  if (estado === 'cargando') return { acceso: 'cargando', error: null, reintentar };
  if (estado === 'error') return { acceso: 'error', error: errorInicio, reintentar };
  if (estado === 'sin-sesion') return { acceso: 'sin-sesion', error: null, reintentar };
  if (!perfil) {
    return errorPerfil
      ? { acceso: 'error', error: errorPerfil, reintentar }
      : { acceso: 'cargando', error: null, reintentar };
  }
  if (!perfil.perfilCompleto) return { acceso: 'perfil-incompleto', error: null, reintentar };
  if (!perfil.terminosVigentes) return { acceso: 'terminos-pendientes', error: null, reintentar };
  return { acceso: esPropietario ? 'propietario' : 'sin-propietario', error: null, reintentar };
}

function RedireccionSinSesion() {
  const { sesionPerdida } = useSesion();
  const ubicacion = useLocation();
  const estado = sesionPerdida
    ? crearEstadoSesionCerrada(ubicacion, sesionPerdida.usuarioId)
    : undefined;
  return <Navigate to="/iniciar-sesion" replace state={estado} />;
}

// Rutas de administracion: solo propietarios.
export function SoloPropietario() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso === 'perfil-incompleto') return <Navigate to={RUTA_COMPLETAR_PERFIL} replace />;
  if (acceso === 'terminos-pendientes') return <Navigate to={RUTA_ACEPTAR_TERMINOS} replace />;
  if (acceso === 'sin-propietario') return <Navigate to="/sin-acceso" replace />;
  return <Outlet />;
}

// AUT-09: rutas que trabajan sobre una barberia (van dentro de SoloPropietario). Con varias y
// ninguna elegida → /elegir-barberia. La que se eligio sola (una, o la primera por nombre si la
// guardada ya no aparece) se guarda para las proximas visitas.
export function ConBarberiaActiva() {
  const { resultado, elegir } = useBarberiaActiva();
  const { membresiaGuardadaId } = useSesion();
  const elegidaId = resultado.estado === 'elegida' ? resultado.membresia.id : null;
  useEffect(() => {
    if (elegidaId && elegidaId !== membresiaGuardadaId) elegir(elegidaId);
  }, [elegidaId, membresiaGuardadaId, elegir]);
  if (resultado.estado === 'elegir') return <Navigate to="/elegir-barberia" replace />;
  if (resultado.estado === 'ninguna') return <Navigate to="/sin-acceso" replace />;
  return <Outlet />;
}

// /registrar-barberia (AUT-10, D-13): cualquier usuario con sesion, sea o no propietario.
export function ConSesion() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso === 'perfil-incompleto') return <Navigate to={RUTA_COMPLETAR_PERFIL} replace />;
  if (acceso === 'terminos-pendientes') return <Navigate to={RUTA_ACEPTAR_TERMINOS} replace />;
  return <Outlet />;
}

// /sin-acceso: con sesion y sin membresia PROPIETARIO.
export function SoloSinPropietario() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso === 'perfil-incompleto') return <Navigate to={RUTA_COMPLETAR_PERFIL} replace />;
  if (acceso === 'terminos-pendientes') return <Navigate to={RUTA_ACEPTAR_TERMINOS} replace />;
  if (acceso === 'propietario') return <Navigate to="/" replace />;
  return <Outlet />;
}

// /completar-perfil (D-40): con sesion y sin telefono; nada mas se abre hasta completarlo.
export function SoloPerfilIncompleto() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso !== 'perfil-incompleto') return <Navigate to="/" replace />;
  return <Outlet />;
}

// /aceptar-terminos (D-53, RN-CTA-A): con sesion, perfil completo y sin la version vigente aceptada.
export function SoloTerminosPendientes() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso !== 'terminos-pendientes') return <Navigate to="/" replace />;
  return <Outlet />;
}

// /iniciar-sesion, /registro, /recuperar-clave y /verificar-correo: con la sesion abierta se entra;
// si la renovacion fallo por red, se puede iniciar sesion de nuevo. D-147 (T10.330): si la sesion
// anterior se perdio y vuelve la misma persona (comparando con el id del canje), regresa al destino
// guardado en el estado interno del router; las guardias de destino siguen priorizando perfil
// incompleto, terminos pendientes y eleccion de barberia.
export function SoloSinSesion() {
  const { estado, usuarioSesionId } = useSesion();
  const ubicacion = useLocation();
  if (estado === 'cargando') return <EstadoCarga />;
  if (estado === 'con-sesion') {
    const estadoAcceso = leerEstadoAcceso(ubicacion.state);
    const destino =
      estadoAcceso?.sesionCerrada &&
      estadoAcceso.desde &&
      estadoAcceso.usuarioId &&
      usuarioSesionId &&
      estadoAcceso.usuarioId === usuarioSesionId
        ? estadoAcceso.desde
        : '/';
    return <Navigate to={destino} replace />;
  }
  return <Outlet />;
}
