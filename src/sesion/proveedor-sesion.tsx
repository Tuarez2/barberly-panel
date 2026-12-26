// Estado de la sesion del panel (D-12, AUT-02 a AUT-04, AUT-08, HU-AUT-02, D-147, D-149).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { consultarPerfil } from '@/api/autenticacion';
import { configurarCliente, renovarSesion } from '@/api/cliente';
import type { DatosRenovacionPanel, PerfilUsuario } from '@/api/contrato';

import { almacenBarberiaActiva } from './almacen-barberia-activa';
import {
  almacenSesion,
  cerrarSesionServidor,
  CLAVE_CIERRE_PENDIENTE,
  CLAVE_METODO_ACCESO,
  extraerUsuarioIdDeRegistro,
  intentarCerrarPendiente,
  limpiarTokenRenovacionHeredado,
  type MetodoAcceso,
  renovarTokens,
} from './almacen-sesion';
import { estaInactiva, registrarActividad, tiempoRestanteActividadMs } from './inactividad';
import { esRutaPublicaSinApi } from './rutas-publicas';
import { limpiarDestinoTransferencias, limpiarOrigenRegistro } from './verificacion-correo';

// 'error': la renovacion al abrir fallo por red o servidor; la sesion sigue guardada.
export type EstadoSesion = 'cargando' | 'error' | 'sin-sesion' | 'con-sesion';

export type EntradaSesion = DatosRenovacionPanel & {
  usuario?: { id: string };
  metodoAcceso?: MetodoAcceso | null;
};

export interface SesionPerdida {
  usuarioId: string | null;
}

export interface Sesion {
  estado: EstadoSesion;
  errorInicio: unknown;
  perfil: PerfilUsuario | undefined;
  errorPerfil: unknown;
  // HU-AUT-02: solo una membresia PROPIETARIO (ACTIVO, D-18) entra a la administracion.
  esPropietario: boolean;
  // D-147 (T10.330): id del usuario de la sesion activa (del canje o del perfil) y aviso de
  // sesion perdida automaticamente (nunca por cierre manual, primera visita ni error de red).
  usuarioSesionId: string | null;
  sesionPerdida: SesionPerdida | null;
  // D-149 (retoque): true mientras /panel/cerrar-sesion no haya respondido 204.
  cierrePendiente: boolean;
  consumirSesionPerdida: () => void;
  marcarCierreManual: () => void;
  // D-40, D-149: recibe el tokenAcceso y metadatos del canje del panel.
  entrar: (datos: EntradaSesion) => void;
  // D-151: restaura la sesión en una pestaña que arrancó sin sesión (p. ej. /accion-cuenta).
  restaurarSesion: () => Promise<boolean>;
  salir: () => Promise<void>;
  reintentar: () => void;
  // Vuelve a pedir GET /usuarios/yo (p. ej., tras registrar una barberia, AUT-10).
  recargarPerfil: () => Promise<PerfilUsuario>;
  // D-153: descarta el perfil cacheado cuando falla GET /usuarios/yo tras una accion ya confirmada
  // (cerrar, aceptar, reabrir) para mostrar el estado con "Reintentar" sin volver a la accion.
  descartarPerfilPorFallo: (error: unknown) => void;
  // AUT-09: id de la membresia elegida, guardado en localStorage; la valida useBarberiaActiva.
  membresiaGuardadaId: string | null;
  guardarMembresia: (id: string) => void;
  // D-153 (ajuste 6): limpia solo lo guardado de una barberia cerrada o transferida y sus consultas.
  olvidarUnaBarberia: (barberiaId: string, membresiaId?: string | null) => void;
}

const CLAVE_PERFIL = ['perfil'] as const;
const CANAL_SESION = 'barlis.sesion';

// D-04: texto informativo que identifica la sesion en el servidor.
export const DISPOSITIVO = 'panel web';

// AUT-03: espera maxima de cerrar-sesion; al vencer, la sesion local se borra igual.
export const PLAZO_CIERRE_MS = 5_000;

type MensajeCanalSesion =
  { tipo: 'cierre-manual' } | { tipo: 'sesion-perdida' } | { tipo: 'cierre-confirmado' };

const ContextoSesion = createContext<Sesion | null>(null);

function rutaDelNavegador(): string {
  return window.location.pathname;
}

function recargarInicioPorDefecto(): void {
  window.location.replace('/');
}

function emitirEventoPestanas(mensaje: MensajeCanalSesion): void {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const canal = new BroadcastChannel(CANAL_SESION);
    canal.postMessage(mensaje);
    canal.close();
  } catch {
    // Algunos entornos restringidos no permiten BroadcastChannel.
  }
}

interface PropiedadesProveedor {
  children: ReactNode;
  // Ruta con la que se abrió el panel (solo las pruebas la cambian).
  rutaInicial?: () => string;
  // Recarga en "/" cuando otra pestaña inicia sesión con otro usuario (solo pruebas lo sustituyen).
  recargarEnInicio?: () => void;
}

export function ProveedorSesion({
  children,
  rutaInicial = rutaDelNavegador,
  recargarEnInicio = recargarInicioPorDefecto,
}: PropiedadesProveedor) {
  const clienteConsultas = useQueryClient();
  const [omitirRestauracion] = useState(() => {
    limpiarTokenRenovacionHeredado();
    return esRutaPublicaSinApi(rutaInicial());
  });
  const [cierrePendiente, setCierrePendiente] = useState<boolean>(() =>
    almacenSesion.tieneCierrePendiente(),
  );
  const [estado, setEstado] = useState<EstadoSesion>(() =>
    !almacenSesion.tieneCierrePendiente() &&
    almacenSesion.tieneIndicioSesion() &&
    !omitirRestauracion
      ? 'cargando'
      : 'sin-sesion',
  );
  const [errorInicio, setErrorInicio] = useState<unknown>(null);
  const [errorPerfilPendiente, setErrorPerfilPendiente] = useState<unknown>(null);
  const [intento, setIntento] = useState(0);
  const [membresiaGuardadaId, setMembresiaGuardadaId] = useState(() =>
    almacenSesion.tieneCierrePendiente() ? null : almacenBarberiaActiva.leer(),
  );
  const [usuarioSesionId, setUsuarioSesionId] = useState<string | null>(null);
  const [sesionPerdida, setSesionPerdida] = useState<SesionPerdida | null>(null);
  const usuarioActivoIdRef = useRef<string | null>(null);
  const cerrandoManualmenteRef = useRef(false);
  const perdidaRegistradaRef = useRef(false);
  const recuperandoBarberiaRef = useRef<Set<string>>(new Set());

  // AUT-09: la barberia activa guardada es de quien tenia la sesion; otro usuario no la hereda.
  const olvidarBarberia = useCallback(() => {
    almacenBarberiaActiva.limpiar();
    setMembresiaGuardadaId(null);
  }, []);

  const olvidarUnaBarberia = useCallback(
    (barberiaId: string, membresiaId?: string | null) => {
      almacenBarberiaActiva.limpiarBarberia(barberiaId, membresiaId);
      clienteConsultas.removeQueries({
        predicate: (consulta) =>
          Array.isArray(consulta.queryKey) && consulta.queryKey.includes(barberiaId),
      });
      setMembresiaGuardadaId((actual) => {
        if (!membresiaId || actual === membresiaId) return null;
        return actual;
      });
    },
    [clienteConsultas],
  );

  const limpiarEstadoLocal = useCallback(() => {
    limpiarOrigenRegistro();
    limpiarDestinoTransferencias();
    almacenSesion.limpiar();
    olvidarBarberia();
    clienteConsultas.clear();
    usuarioActivoIdRef.current = null;
    setUsuarioSesionId(null);
    setErrorPerfilPendiente(null);
    setEstado('sin-sesion');
  }, [clienteConsultas, olvidarBarberia]);

  // D-147 (T10.330): cierre manual o eliminacion de cuenta siempre gana frente a un 401 en vuelo.
  const marcarCierreManual = useCallback(() => {
    cerrandoManualmenteRef.current = true;
    setSesionPerdida(null);
  }, []);

  const olvidarPorCierreManual = useCallback(
    (propagar = true) => {
      cerrandoManualmenteRef.current = true;
      setSesionPerdida(null);
      if (propagar) emitirEventoPestanas({ tipo: 'cierre-manual' });
      limpiarEstadoLocal();
    },
    [limpiarEstadoLocal],
  );

  // D-12, D-147 (T10.330): perdida automatica de sesion (401 AUTENTICACION_REQUERIDA, renovacion
  // rechazada o inactividad de 12 h). Solo cuenta la primera perdida para no pisar el usuarioId.
  const perderSesion = useCallback(
    (propagar = true) => {
      if (cerrandoManualmenteRef.current || perdidaRegistradaRef.current) return;
      perdidaRegistradaRef.current = true;
      const usuarioId = usuarioActivoIdRef.current ?? almacenSesion.usuarioGuardadoId();
      if (propagar) emitirEventoPestanas({ tipo: 'sesion-perdida' });
      limpiarEstadoLocal();
      setSesionPerdida({ usuarioId });
    },
    [limpiarEstadoLocal],
  );

  const consumirSesionPerdida = useCallback(() => {
    setSesionPerdida(null);
  }, []);

  // D-53, RN-CTA-A: marca terminosVigentes=false al instante para que las guardias lleven a
  // /aceptar-terminos sin mostrar el error, e invalida el perfil para traer la version vigente.
  const marcarTerminosPendientes = useCallback(() => {
    clienteConsultas.setQueryData<PerfilUsuario>(CLAVE_PERFIL, (anterior) =>
      anterior ? { ...anterior, terminosVigentes: false } : anterior,
    );
    void clienteConsultas.invalidateQueries({ queryKey: CLAVE_PERFIL });
  }, [clienteConsultas]);

  // D-153 (T10.350): si otra pestana u otro dueno cerro o transfirio la barberia abierta, un 404
  // recarga el perfil una sola vez; si la membresia desaparecio, limpia solo esa barberia y sale.
  const manejarBarberiaNoEncontrada = useCallback(
    (barberiaId: string) => {
      const perfilActual = clienteConsultas.getQueryData<PerfilUsuario>(CLAVE_PERFIL);
      const membresiaActual = perfilActual?.membresias.find(
        (m) => m.rol === 'PROPIETARIO' && m.barberia.id.toLowerCase() === barberiaId,
      );
      if (!membresiaActual) return;
      if (recuperandoBarberiaRef.current.has(barberiaId)) return;
      recuperandoBarberiaRef.current.add(barberiaId);
      void clienteConsultas
        .fetchQuery({
          queryKey: CLAVE_PERFIL,
          queryFn: consultarPerfil,
          staleTime: 0,
          retry: false,
        })
        .then((actualizado) => {
          const sigueActiva = actualizado.membresias.some(
            (m) => m.rol === 'PROPIETARIO' && m.barberia.id.toLowerCase() === barberiaId,
          );
          if (!sigueActiva) {
            olvidarUnaBarberia(membresiaActual.barberia.id, membresiaActual.id);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          recuperandoBarberiaRef.current.delete(barberiaId);
        });
    },
    [clienteConsultas, olvidarUnaBarberia],
  );

  // Va antes de la renovacion inicial: los efectos corren en orden.
  useEffect(() => {
    configurarCliente({
      obtenerTokenAcceso: almacenSesion.tokenAcceso,
      renovarSesion: renovarTokens,
      alSesionInvalida: () => perderSesion(true),
      alTerminosPendientes: marcarTerminosPendientes,
      alBarberiaNoEncontrada: manejarBarberiaNoEncontrada,
    });
    return () => configurarCliente({});
  }, [perderSesion, marcarTerminosPendientes, manejarBarberiaNoEncontrada]);

  // Mantiene sincronizado el aviso de cierre pendiente dentro de esta pestaña.
  useEffect(() => almacenSesion.suscribirCierrePendiente(setCierrePendiente), []);

  // D-149 (T10.333): primera visita sin `barberly.metodoAcceso` no llama a la API. Con cierre
  // pendiente nunca renueva: reintenta cerrar primero. Con indicio, renueva con la cookie HttpOnly
  // (respetando inactividad 12 h y D-147 si fue rechazada).
  useEffect(() => {
    if (omitirRestauracion) return;
    if (almacenSesion.tieneCierrePendiente()) {
      if (almacenSesion.tieneIndicioSesion()) almacenSesion.limpiar();
      almacenBarberiaActiva.limpiar();
      void intentarCerrarPendiente().then((confirmado) => {
        if (confirmado) emitirEventoPestanas({ tipo: 'cierre-confirmado' });
      });
      return;
    }
    const habiaIndicio = almacenSesion.tieneIndicioSesion();
    if (!habiaIndicio) return;
    const usuarioPrevioId = almacenSesion.usuarioGuardadoId();
    let activo = true;
    renovarSesion().then(
      (renovada) => {
        if (!activo) return;
        if (!renovada) {
          olvidarBarberia();
          if (!cerrandoManualmenteRef.current && !perdidaRegistradaRef.current) {
            perdidaRegistradaRef.current = true;
            setSesionPerdida({ usuarioId: usuarioPrevioId });
          }
          setEstado('sin-sesion');
          return;
        }
        if (usuarioPrevioId) usuarioActivoIdRef.current = usuarioPrevioId;
        registrarActividad(Date.now(), true);
        setEstado('con-sesion');
      },
      (error: unknown) => {
        if (!activo) return;
        setErrorInicio(error);
        setEstado('error');
      },
    );
    return () => {
      activo = false;
    };
  }, [intento, olvidarBarberia, omitirRestauracion]);

  // D-149 (retoque): mientras haya un cierre pendiente, reintenta al volver internet o la pestaña.
  useEffect(() => {
    if (!cierrePendiente) return;
    const reintentarAlVolver = () => {
      if (document.visibilityState === 'hidden') return;
      void intentarCerrarPendiente().then((confirmado) => {
        if (confirmado) emitirEventoPestanas({ tipo: 'cierre-confirmado' });
      });
    };
    const reintentarOnline = () => {
      void intentarCerrarPendiente().then((confirmado) => {
        if (confirmado) emitirEventoPestanas({ tipo: 'cierre-confirmado' });
      });
    };
    window.addEventListener('online', reintentarOnline);
    window.addEventListener('focus', reintentarAlVolver);
    document.addEventListener('visibilitychange', reintentarAlVolver);
    return () => {
      window.removeEventListener('online', reintentarOnline);
      window.removeEventListener('focus', reintentarAlVolver);
      document.removeEventListener('visibilitychange', reintentarAlVolver);
    };
  }, [cierrePendiente]);

  // D-149 (T10.333): sincronizar cierre de sesion, cierre pendiente y cambio de persona entre
  // pestañas (BroadcastChannel + storage).
  useEffect(() => {
    let canal: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        canal = new BroadcastChannel(CANAL_SESION);
        canal.onmessage = (evento: MessageEvent<MensajeCanalSesion>) => {
          const tipo = evento.data?.tipo;
          if (tipo === 'cierre-manual') {
            olvidarPorCierreManual(false);
          } else if (tipo === 'sesion-perdida') {
            perderSesion(false);
          } else if (tipo === 'cierre-confirmado') {
            almacenSesion.sincronizarCierreConfirmado();
          }
        };
      } catch {
        canal = null;
      }
    }

    const alCambiarStorage = (evento: StorageEvent) => {
      if (evento.key === null || evento.key === CLAVE_CIERRE_PENDIENTE) {
        setCierrePendiente(almacenSesion.tieneCierrePendiente());
      }
      if (evento.key !== null && evento.key !== CLAVE_METODO_ACCESO) return;
      if (evento.newValue === null) {
        limpiarOrigenRegistro();
        if (almacenSesion.tokenAcceso() !== null) {
          olvidarPorCierreManual(false);
        }
        return;
      }
      // Otra persona inicio sesion en otra pestaña: limpia marca de registro de esta pestaña y,
      // si habia sesion activa de otra persona, descarta token, cache y barberia y recarga en "/".
      const nuevoUsuarioId = extraerUsuarioIdDeRegistro(evento.newValue);
      const activoId = usuarioActivoIdRef.current;
      if (nuevoUsuarioId !== null && nuevoUsuarioId !== activoId) {
        limpiarOrigenRegistro();
      }
      if (activoId !== null && nuevoUsuarioId !== null && nuevoUsuarioId !== activoId) {
        almacenSesion.descartarMemoria();
        olvidarBarberia();
        void clienteConsultas.cancelQueries();
        clienteConsultas.clear();
        usuarioActivoIdRef.current = null;
        setUsuarioSesionId(null);
        setEstado('cargando');
        recargarEnInicio();
      }
    };
    window.addEventListener('storage', alCambiarStorage);
    return () => {
      canal?.close();
      window.removeEventListener('storage', alCambiarStorage);
    };
  }, [clienteConsultas, olvidarBarberia, olvidarPorCierreManual, perderSesion, recargarEnInicio]);

  // D-149 (T10.333, ajuste 5): cierre por 12 h sin clic, tecla, toque ni desplazamiento.
  // Revisa tambien al volver a la pestaña (visibilitychange) y al recuperar el foco (window focus).
  useEffect(() => {
    if (estado !== 'con-sesion') return;

    let temporizador: ReturnType<typeof setTimeout> | null = null;

    const cerrarPorInactividad = () => {
      almacenSesion.marcarCierrePendiente();
      perderSesion(true);
      void intentarCerrarPendiente().then((confirmado) => {
        if (confirmado) emitirEventoPestanas({ tipo: 'cierre-confirmado' });
      });
    };

    const programarRevision = () => {
      if (temporizador !== null) clearTimeout(temporizador);
      if (estaInactiva()) {
        cerrarPorInactividad();
        return;
      }
      const espera = Math.max(1_000, tiempoRestanteActividadMs());
      temporizador = setTimeout(() => {
        if (estaInactiva()) {
          cerrarPorInactividad();
        } else {
          programarRevision();
        }
      }, espera);
    };

    const alActividadUsuario = () => {
      if (estaInactiva()) {
        cerrarPorInactividad();
        return;
      }
      registrarActividad(Date.now());
      programarRevision();
    };

    const alVolver = () => {
      if (document.visibilityState === 'hidden') return;
      if (estaInactiva()) {
        cerrarPorInactividad();
      } else {
        programarRevision();
      }
    };

    programarRevision();
    const eventos: (keyof WindowEventMap)[] = [
      'click',
      'keydown',
      'touchstart',
      'pointerdown',
      'scroll',
    ];
    for (const nombre of eventos) {
      window.addEventListener(nombre, alActividadUsuario, { passive: true });
    }
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);

    return () => {
      if (temporizador !== null) clearTimeout(temporizador);
      for (const nombre of eventos) {
        window.removeEventListener(nombre, alActividadUsuario);
      }
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [estado, perderSesion]);

  // AUT-08, D-154: las membresias deciden a donde entra. Se pausa cuando errorPerfilPendiente esta
  // activo para retirar el perfil cacheado sin lanzar una recarga automatica antes de "Reintentar".
  const consultaPerfil = useQuery({
    queryKey: CLAVE_PERFIL,
    queryFn: consultarPerfil,
    enabled: estado === 'con-sesion' && errorPerfilPendiente === null,
  });
  const { refetch: volverAConsultarPerfil } = consultaPerfil;
  const perfil =
    estado === 'con-sesion' && errorPerfilPendiente === null ? consultaPerfil.data : undefined;

  useEffect(() => {
    if (errorPerfilPendiente !== null) {
      clienteConsultas.removeQueries({ queryKey: CLAVE_PERFIL });
    }
  }, [clienteConsultas, errorPerfilPendiente]);

  useEffect(() => {
    if (perfil?.id) usuarioActivoIdRef.current = perfil.id;
  }, [perfil?.id]);

  const entrar = useCallback(
    (datos: EntradaSesion) => {
      cerrandoManualmenteRef.current = false;
      perdidaRegistradaRef.current = false;
      setSesionPerdida(null);
      almacenSesion.guardarTokenAcceso(datos.tokenAcceso);
      almacenSesion.guardarIndicioSesion(datos.usuario?.id ?? null, datos.metodoAcceso ?? null);
      registrarActividad(Date.now(), true);
      usuarioActivoIdRef.current = datos.usuario?.id ?? null;
      setUsuarioSesionId(datos.usuario?.id ?? null);
      olvidarBarberia();
      clienteConsultas.removeQueries({ queryKey: CLAVE_PERFIL });
      setErrorInicio(null);
      setErrorPerfilPendiente(null);
      setEstado('con-sesion');
    },
    [clienteConsultas, olvidarBarberia],
  );

  // D-151 (T10.341, ajuste 2): restaura la sesión con la cookie HttpOnly recién emitida en otra
  // pestaña (botón "Continuar" en /accion-cuenta) sin pedir contraseña.
  const restaurarSesion = useCallback(async (): Promise<boolean> => {
    const renovada = await renovarTokens();
    if (!renovada) return false;
    const usuarioId = almacenSesion.usuarioGuardadoId();
    cerrandoManualmenteRef.current = false;
    perdidaRegistradaRef.current = false;
    setSesionPerdida(null);
    registrarActividad(Date.now(), true);
    usuarioActivoIdRef.current = usuarioId;
    setUsuarioSesionId(usuarioId);
    olvidarBarberia();
    clienteConsultas.removeQueries({ queryKey: CLAVE_PERFIL });
    setErrorInicio(null);
    setEstado('con-sesion');
    return true;
  }, [clienteConsultas, olvidarBarberia]);

  // AUT-03, D-147, D-149: revoca esta sesion en el servidor solo con la cookie y la borra aqui
  // aunque falle la red o la API no responda dentro del plazo (dejando cierrePendiente hasta 204).
  // Marca cierre manual antes de cualquier red para que un 401 concurrente nunca muestre "Tu sesion se cerro".
  const salir = useCallback(async () => {
    marcarCierreManual();
    const confirmado = await cerrarSesionServidor(PLAZO_CIERRE_MS);
    if (confirmado) emitirEventoPestanas({ tipo: 'cierre-confirmado' });
    olvidarPorCierreManual(true);
  }, [marcarCierreManual, olvidarPorCierreManual]);

  const guardarMembresia = useCallback((id: string) => {
    almacenBarberiaActiva.guardar(id);
    setMembresiaGuardadaId(id);
  }, []);

  // Rechaza si GET /usuarios/yo falla; el perfil anterior sigue en la cache.
  const recargarPerfil = useCallback(async () => {
    const actualizado = await clienteConsultas.fetchQuery({
      queryKey: CLAVE_PERFIL,
      queryFn: consultarPerfil,
      staleTime: 0,
      retry: false,
    });
    setErrorPerfilPendiente(null);
    return actualizado;
  }, [clienteConsultas]);

  const descartarPerfilPorFallo = useCallback(
    (error: unknown) => {
      void clienteConsultas.cancelQueries({ queryKey: CLAVE_PERFIL });
      setErrorPerfilPendiente(error);
    },
    [clienteConsultas],
  );

  const reintentar = useCallback(() => {
    if (estado === 'error') {
      if (almacenSesion.tieneCierrePendiente() || !almacenSesion.tieneIndicioSesion()) {
        if (almacenSesion.tieneCierrePendiente()) {
          almacenSesion.limpiar();
          olvidarBarberia();
          void intentarCerrarPendiente().then((confirmado) => {
            if (confirmado) emitirEventoPestanas({ tipo: 'cierre-confirmado' });
          });
        }
        setEstado('sin-sesion');
        return;
      }
      setEstado('cargando');
      setIntento((valor) => valor + 1);
      return;
    }
    if (errorPerfilPendiente !== null) {
      clienteConsultas.removeQueries({ queryKey: CLAVE_PERFIL });
      setErrorPerfilPendiente(null);
      return;
    }
    void volverAConsultarPerfil();
  }, [clienteConsultas, errorPerfilPendiente, estado, olvidarBarberia, volverAConsultarPerfil]);

  const esPropietario = perfil?.membresias.some((m) => m.rol === 'PROPIETARIO') ?? false;
  const errorPerfil =
    estado === 'con-sesion'
      ? (errorPerfilPendiente ?? (consultaPerfil.isFetching ? null : consultaPerfil.error))
      : null;
  const usuarioIdActual = usuarioSesionId ?? perfil?.id ?? null;

  const valor = useMemo<Sesion>(
    () => ({
      estado,
      errorInicio,
      perfil,
      errorPerfil,
      esPropietario,
      usuarioSesionId: usuarioIdActual,
      sesionPerdida,
      cierrePendiente,
      consumirSesionPerdida,
      marcarCierreManual,
      entrar,
      restaurarSesion,
      salir,
      reintentar,
      recargarPerfil,
      descartarPerfilPorFallo,
      membresiaGuardadaId,
      guardarMembresia,
      olvidarUnaBarberia,
    }),
    [
      estado,
      errorInicio,
      perfil,
      errorPerfil,
      esPropietario,
      usuarioIdActual,
      sesionPerdida,
      cierrePendiente,
      consumirSesionPerdida,
      marcarCierreManual,
      entrar,
      restaurarSesion,
      salir,
      reintentar,
      recargarPerfil,
      descartarPerfilPorFallo,
      membresiaGuardadaId,
      guardarMembresia,
      olvidarUnaBarberia,
    ],
  );

  return <ContextoSesion.Provider value={valor}>{children}</ContextoSesion.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSesion(): Sesion {
  const sesion = useContext(ContextoSesion);
  if (!sesion) throw new Error('useSesion va dentro de ProveedorSesion');
  return sesion;
}
