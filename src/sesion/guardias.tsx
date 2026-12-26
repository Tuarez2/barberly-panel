// Proteccion de rutas del panel (HU-AUT-02, AUT-08, D-10, D-40, D-147, D-151): sin sesion →
// /iniciar-sesion (con estado interno si la sesion se perdio sola); perfil incompleto (nombre o
// telefono si ya es propietario; solo nombre/terminos si aun no lo es) → /completar-perfil;
// terminos pendientes → /aceptar-terminos; sin membresia PROPIETARIO → /registrar-barberia si vino
// de /registro en esta pestaña o /sin-acceso en caso contrario; con PROPIETARIO → administracion.
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';

import type { PerfilUsuario } from '@/api/contrato';
import { useMisTransferencias } from '@/api/propiedad';
import { EstadoCarga } from '@/pantallas/estado-carga';
import { EstadoError } from '@/pantallas/estado-error';
import { nombreInicialPerfil } from '@/utilidades/nombre-perfil';

import { useBarberiaActiva } from './barberia-activa';
import { crearEstadoSesionCerrada, leerEstadoAcceso } from './estado-acceso';
import { useSesion } from './proveedor-sesion';
import {
  limpiarOrigenRegistro,
  marcarDestinoTransferencias,
  tieneDestinoTransferencias,
  tieneOrigenRegistro,
} from './verificacion-correo';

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

export interface RequisitosPerfilPanel {
  esPropietario: boolean;
  faltaNombre: boolean;
  faltaTelefono: boolean;
  faltanTerminos: boolean;
  requiereCompletarPerfil: boolean;
}

// D-151 (T10.342): perfilCompleto de la API no cambia de significado (la app lo usa). En el panel,
// quien aun no es propietario no necesita telefono antes de registrar su barberia: solo pasa por
// /completar-perfil si le falta un nombre valido o aceptar los terminos en su primer acceso.
export function requisitosPerfilPanel(perfil: PerfilUsuario): RequisitosPerfilPanel {
  const esPropietario = perfil.membresias.some((m) => m.rol === 'PROPIETARIO');
  const faltaNombre = nombreInicialPerfil(perfil.nombre) === '';
  const faltaTelefono = esPropietario && !perfil.telefono;
  const faltanTerminos = !perfil.terminosVigentes;
  const requiereCompletarPerfil =
    faltaNombre || faltaTelefono || (!esPropietario && !perfil.perfilCompleto && faltanTerminos);
  return {
    esPropietario,
    faltaNombre,
    faltaTelefono,
    faltanTerminos,
    requiereCompletarPerfil,
  };
}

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
  const requisitos = requisitosPerfilPanel(perfil);
  if (requisitos.requiereCompletarPerfil) {
    return { acceso: 'perfil-incompleto', error: null, reintentar };
  }
  if (requisitos.faltanTerminos) {
    return { acceso: 'terminos-pendientes', error: null, reintentar };
  }
  return { acceso: esPropietario ? 'propietario' : 'sin-propietario', error: null, reintentar };
}

function RedireccionSinSesion() {
  const { sesionPerdida } = useSesion();
  const ubicacion = useLocation();
  useEffect(() => {
    if (ubicacion.pathname === '/transferencias') {
      marcarDestinoTransferencias();
    }
  }, [ubicacion.pathname]);
  const estado = sesionPerdida
    ? crearEstadoSesionCerrada(ubicacion, sesionPerdida.usuarioId)
    : undefined;
  return <Navigate to="/iniciar-sesion" replace state={estado} />;
}

// Rutas de administracion: solo propietarios.
export function SoloPropietario() {
  const { acceso, error, reintentar } = useAcceso();
  const transferencias = useMisTransferencias(acceso === 'sin-propietario');
  useEffect(() => {
    if (acceso === 'propietario') limpiarOrigenRegistro();
  }, [acceso]);
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso === 'perfil-incompleto') return <Navigate to={RUTA_COMPLETAR_PERFIL} replace />;
  if (acceso === 'terminos-pendientes') return <Navigate to={RUTA_ACEPTAR_TERMINOS} replace />;
  if (tieneDestinoTransferencias()) return <Navigate to="/transferencias" replace />;
  if (acceso === 'sin-propietario') {
    if (transferencias.isPending) return <EstadoCarga />;
    // D-153 (ajuste 4): si hay una transferencia pendiente, tiene prioridad sobre registrar
    // barberia y sobre /sin-acceso. Si falla, sigue el acceso normal.
    if ((transferencias.data?.length ?? 0) > 0) {
      return <Navigate to="/transferencias" replace />;
    }
    const destino = tieneOrigenRegistro() ? '/registrar-barberia' : '/sin-acceso';
    return <Navigate to={destino} replace />;
  }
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
  const transferencias = useMisTransferencias(acceso === 'sin-propietario');
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso === 'perfil-incompleto') return <Navigate to={RUTA_COMPLETAR_PERFIL} replace />;
  if (acceso === 'terminos-pendientes') return <Navigate to={RUTA_ACEPTAR_TERMINOS} replace />;
  if (tieneDestinoTransferencias()) return <Navigate to="/transferencias" replace />;
  if (acceso === 'propietario') return <Navigate to="/" replace />;
  if (transferencias.isPending) return <EstadoCarga />;
  if ((transferencias.data?.length ?? 0) > 0) {
    return <Navigate to="/transferencias" replace />;
  }
  return <Outlet />;
}

// /completar-perfil (D-40, D-151): propietario sin telefono o cuenta nueva a la que falta nombre
// valido o aceptar terminos. Nada mas se abre hasta completarlo.
export function SoloPerfilIncompleto() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso !== 'perfil-incompleto') {
    return <Navigate to={tieneDestinoTransferencias() ? '/transferencias' : '/'} replace />;
  }
  return <Outlet />;
}

// /aceptar-terminos (D-53, RN-CTA-A): con sesion, perfil completo y sin la version vigente aceptada.
export function SoloTerminosPendientes() {
  const { acceso, error, reintentar } = useAcceso();
  if (acceso === 'cargando') return <EstadoCarga />;
  if (acceso === 'error') return <EstadoError error={error} alReintentar={reintentar} />;
  if (acceso === 'sin-sesion') return <RedireccionSinSesion />;
  if (acceso !== 'terminos-pendientes') {
    return <Navigate to={tieneDestinoTransferencias() ? '/transferencias' : '/'} replace />;
  }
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
    if (tieneDestinoTransferencias()) {
      return <Navigate to="/transferencias" replace />;
    }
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
