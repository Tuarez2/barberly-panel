// Estado de la sesion del panel (D-12, AUT-02 a AUT-04, AUT-08, HU-AUT-02).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { cerrarSesion, consultarPerfil } from '@/api/autenticacion';
import { configurarCliente, renovarSesion } from '@/api/cliente';
import type { DatosRenovacion, PerfilUsuario } from '@/api/contrato';

import { esRutaPublicaSinApi } from './rutas-publicas';
import { almacenSesion, type MetodoAcceso, renovarTokens } from './almacen-sesion';
import { almacenBarberiaActiva } from './almacen-barberia-activa';

// 'error': la renovacion al abrir fallo por red o servidor; la sesion sigue guardada.
export type EstadoSesion = 'cargando' | 'error' | 'sin-sesion' | 'con-sesion';

export type EntradaSesion = DatosRenovacion & {
  usuario?: { id: string };
  metodoAcceso?: MetodoAcceso | null;
};

export interface Sesion {
  estado: EstadoSesion;
  errorInicio: unknown;
  perfil: PerfilUsuario | undefined;
  errorPerfil: unknown;
  // HU-AUT-02: solo una membresia PROPIETARIO (ACTIVO, D-18) entra a la administracion.
  esPropietario: boolean;
  // D-40: recibe los tokens del canje de Firebase.
  entrar: (datos: EntradaSesion) => void;
  salir: () => Promise<void>;
  reintentar: () => void;
  // Vuelve a pedir GET /usuarios/yo (p. ej., tras registrar una barberia, AUT-10).
  recargarPerfil: () => Promise<PerfilUsuario>;
  // AUT-09: id de la membresia elegida, guardado en localStorage; la valida useBarberiaActiva.
  membresiaGuardadaId: string | null;
  guardarMembresia: (id: string) => void;
}

const CLAVE_PERFIL = ['perfil'] as const;

// D-04: texto informativo que identifica la sesion en el servidor.
export const DISPOSITIVO = 'panel web';

// AUT-03: espera maxima de cerrar-sesion; al vencer, la sesion local se borra igual.
export const PLAZO_CIERRE_MS = 5_000;

const ContextoSesion = createContext<Sesion | null>(null);

function rutaDelNavegador(): string {
  return window.location.pathname;
}

interface PropiedadesProveedor {
  children: ReactNode;
  // Ruta con la que se abrió el panel (solo las pruebas la cambian).
  rutaInicial?: () => string;
}

export function ProveedorSesion({
  children,
  rutaInicial = rutaDelNavegador,
}: PropiedadesProveedor) {
  const clienteConsultas = useQueryClient();
  const [omitirRestauracion] = useState(() => esRutaPublicaSinApi(rutaInicial()));
  const [estado, setEstado] = useState<EstadoSesion>(() =>
    almacenSesion.tokenRenovacion() && !omitirRestauracion ? 'cargando' : 'sin-sesion',
  );
  const [errorInicio, setErrorInicio] = useState<unknown>(null);
  const [intento, setIntento] = useState(0);
  const [membresiaGuardadaId, setMembresiaGuardadaId] = useState(almacenBarberiaActiva.leer);

  // AUT-09: la barberia activa guardada es de quien tenia la sesion; otro usuario no la hereda.
  const olvidarBarberia = useCallback(() => {
    almacenBarberiaActiva.limpiar();
    setMembresiaGuardadaId(null);
  }, []);

  // D-12, AUT-09: borra la sesion local (memoria y localStorage), la barberia activa guardada y lo
  // que se consulto con ella.
  const olvidar = useCallback(() => {
    almacenSesion.limpiar();
    olvidarBarberia();
    clienteConsultas.clear();
    setEstado('sin-sesion');
  }, [clienteConsultas, olvidarBarberia]);

  // D-53, RN-CTA-A: marca terminosVigentes=false al instante para que las guardias lleven a
  // /aceptar-terminos sin mostrar el error, e invalida el perfil para traer la version vigente.
  const marcarTerminosPendientes = useCallback(() => {
    clienteConsultas.setQueryData<PerfilUsuario>(CLAVE_PERFIL, (anterior) =>
      anterior ? { ...anterior, terminosVigentes: false } : anterior,
    );
    void clienteConsultas.invalidateQueries({ queryKey: CLAVE_PERFIL });
  }, [clienteConsultas]);

  // Va antes de la renovacion inicial: los efectos corren en orden.
  useEffect(() => {
    configurarCliente({
      obtenerTokenAcceso: almacenSesion.tokenAcceso,
      renovarSesion: renovarTokens,
      alSesionInvalida: olvidar,
      alTerminosPendientes: marcarTerminosPendientes,
    });
    return () => configurarCliente({});
  }, [olvidar, marcarTerminosPendientes]);

  // HU-AUT-02: con un token de renovacion guardado, al abrir el panel se renueva y sigue dentro.
  // Comparte la promesa del cliente: en StrictMode o con solicitudes en curso hay una sola.
  useEffect(() => {
    if (omitirRestauracion) return;
    let activo = true;
    renovarSesion().then(
      (renovada) => {
        if (!activo) return;
        // Sin sesion que recuperar (rechazada o sin token): tampoco queda su barberia activa.
        if (!renovada) olvidarBarberia();
        setEstado(renovada ? 'con-sesion' : 'sin-sesion');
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

  // AUT-08: las membresias deciden a donde entra.
  const consultaPerfil = useQuery({
    queryKey: CLAVE_PERFIL,
    queryFn: consultarPerfil,
    enabled: estado === 'con-sesion',
  });
  const { refetch: volverAConsultarPerfil } = consultaPerfil;
  const perfil = estado === 'con-sesion' ? consultaPerfil.data : undefined;

  const entrar = useCallback(
    (datos: EntradaSesion) => {
      almacenSesion.guardar(datos);
      if (datos.usuario?.id && datos.metodoAcceso) {
        almacenSesion.guardarMetodoAcceso(datos.usuario.id, datos.metodoAcceso);
      } else {
        almacenSesion.limpiarMetodoAcceso();
      }
      olvidarBarberia();
      clienteConsultas.removeQueries({ queryKey: CLAVE_PERFIL });
      setErrorInicio(null);
      setEstado('con-sesion');
    },
    [clienteConsultas, olvidarBarberia],
  );

  // AUT-03: revoca esta sesion en el servidor y la borra aqui aunque falle la red o la API no
  // responda dentro del plazo.
  const salir = useCallback(async () => {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), PLAZO_CIERRE_MS);
    const vencido = new Promise<void>((resolver) =>
      controlador.signal.addEventListener('abort', () => resolver()),
    );
    const cerrar = async () => {
      const tokenRenovacion = almacenSesion.tokenRenovacion();
      if (!tokenRenovacion) return;
      await cerrarSesion(tokenRenovacion, controlador.signal).catch(() => undefined);
      // Si el token de acceso habia vencido, el cliente renovo y roto el de renovacion: se cierra
      // el nuevo, que es el que sigue vigente.
      const rotado = almacenSesion.tokenRenovacion();
      if (rotado && rotado !== tokenRenovacion && !controlador.signal.aborted) {
        await cerrarSesion(rotado, controlador.signal).catch(() => undefined);
      }
    };
    await Promise.race([cerrar(), vencido]);
    clearTimeout(temporizador);
    controlador.abort();
    olvidar();
  }, [olvidar]);

  const guardarMembresia = useCallback((id: string) => {
    almacenBarberiaActiva.guardar(id);
    setMembresiaGuardadaId(id);
  }, []);

  // Rechaza si GET /usuarios/yo falla; el perfil anterior sigue en la cache.
  const recargarPerfil = useCallback(
    () =>
      clienteConsultas.fetchQuery({
        queryKey: CLAVE_PERFIL,
        queryFn: consultarPerfil,
        staleTime: 0,
        retry: false,
      }),
    [clienteConsultas],
  );

  const reintentar = useCallback(() => {
    if (estado === 'error') {
      setEstado('cargando');
      setIntento((valor) => valor + 1);
      return;
    }
    void volverAConsultarPerfil();
  }, [estado, volverAConsultarPerfil]);

  const esPropietario = perfil?.membresias.some((m) => m.rol === 'PROPIETARIO') ?? false;
  const errorPerfil = estado === 'con-sesion' ? consultaPerfil.error : null;

  const valor = useMemo<Sesion>(
    () => ({
      estado,
      errorInicio,
      perfil,
      errorPerfil,
      esPropietario,
      entrar,
      salir,
      reintentar,
      recargarPerfil,
      membresiaGuardadaId,
      guardarMembresia,
    }),
    [
      estado,
      errorInicio,
      perfil,
      errorPerfil,
      esPropietario,
      entrar,
      salir,
      reintentar,
      recargarPerfil,
      membresiaGuardadaId,
      guardarMembresia,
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
