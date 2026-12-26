// Acceso con Firebase (D-40, AUT-01, AUT-02, E4B.P T8.67, E4D.BS D-151): Firebase identifica, el
// ID token se canjea en POST /autenticacion/panel/firebase por la sesion de la API (D-12, D-149) y
// la de Firebase se cierra. Google corre en un canal independiente del formulario de correo.
import { useMutation } from '@tanstack/react-query';
import type { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { ErrorApi } from '@/api/cliente';
import type { DatosSesionPanel } from '@/api/contrato';
import { cerrarFirebase, enviarVerificacion } from '@/firebase/acceso';
import { codigoFirebase } from '@/textos/errores';

import { nombreDispositivoActual } from '@/utilidades/dispositivo';

import { canjearPanelSeguro, type MetodoAcceso } from './almacen-sesion';
import { useSesion } from './proveedor-sesion';
import {
  INTERVALO_REENVIO_VERIFICACION_MS,
  limpiarOrigenRegistro,
  marcarOrigenRegistro,
  registrarEnvioVerificacion,
  ultimoEnvioVerificacion,
} from './verificacion-correo';

export const RUTA_VERIFICAR_CORREO = '/verificar-correo';

const CODIGOS_POPUP_CANCELADO = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

export function esCorreoNoVerificado(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO';
}

export function esDemasiadosIntentosApi(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'DEMASIADAS_SOLICITUDES';
}

export function esPopupCancelado(error: unknown): boolean {
  const codigo = codigoFirebase(error);
  return codigo !== null && CODIGOS_POPUP_CANCELADO.has(codigo);
}

export function metodoDeUsuarioFirebase(usuario: Pick<User, 'providerData'>): MetodoAcceso | null {
  if (!Array.isArray(usuario.providerData) || usuario.providerData.length === 0) return null;
  if (usuario.providerData.some((proveedor) => proveedor.providerId === 'password')) {
    return 'correo';
  }
  if (usuario.providerData.some((proveedor) => proveedor.providerId === 'google.com')) {
    return 'google';
  }
  return null;
}

export type ResultadoCanjeFirebase = DatosSesionPanel & {
  metodoAcceso: MetodoAcceso | null;
};

export type EstadoEnvioVerificacion = 'enviado' | 'fallo' | 'reciente' | 'limite';

export interface EstadoNavegacionVerificacion {
  aceptarTerminos: boolean;
  desdeRegistro: boolean;
  nombreRegistro?: string;
  envio: EstadoEnvioVerificacion;
  ultimoEnvioEn: number | null;
}

// verificado: la persona dice que ya abrio el enlace; se recarga el usuario y se pide un token nuevo,
// porque el anterior todavia dice email_verified falso.
export async function canjear(
  usuario: User,
  verificado = false,
  aceptarTerminos?: boolean,
): Promise<ResultadoCanjeFirebase> {
  try {
    if (verificado) await usuario.reload();
    const metodoAcceso = metodoDeUsuarioFirebase(usuario);
    const idToken = await usuario.getIdToken(verificado);
    const datos = await canjearPanelSeguro({
      idToken,
      dispositivo: nombreDispositivoActual(),
      ...(aceptarTerminos ? { aceptarTerminos: true } : {}),
    });
    await cerrarFirebase();
    return { ...datos, metodoAcceso };
  } catch (error) {
    // La API respondio que no: la de Firebase ya no sirve. Sin red (de Firebase o de la API) se
    // conserva para reintentar.
    const rechazado = error instanceof ErrorApi && error.codigo !== 'SIN_CONEXION';
    if (rechazado && !esCorreoNoVerificado(error)) await cerrarFirebase();
    throw error;
  }
}

async function prepararVerificacionInicial(
  usuario: User,
  forzarEnvio: boolean,
): Promise<{ envio: EstadoEnvioVerificacion; ultimoEnvioEn: number | null }> {
  const uid = usuario.uid ?? '';
  if (!forzarEnvio && uid) {
    const ultimo = ultimoEnvioVerificacion(uid);
    if (ultimo !== null && Date.now() - ultimo <= INTERVALO_REENVIO_VERIFICACION_MS) {
      return { envio: 'reciente', ultimoEnvioEn: ultimo };
    }
  }
  try {
    await enviarVerificacion(usuario);
    const ahora = registrarEnvioVerificacion(uid);
    return { envio: 'enviado', ultimoEnvioEn: ahora };
  } catch (error) {
    if (esDemasiadosIntentosApi(error)) {
      return { envio: 'limite', ultimoEnvioEn: null };
    }
    return { envio: 'fallo', ultimoEnvioEn: null };
  }
}

export type SolicitudAccesoFirebase =
  | (() => Promise<User>)
  | {
      iniciar: () => Promise<User>;
      aceptarTerminos?: boolean;
      desdeRegistro?: boolean;
      nombreRegistro?: string;
    };

export interface OpcionesGoogle {
  desdeRegistro?: boolean;
}

type ResultadoAccesoCorreo =
  | { tipo: 'sesion'; datos: ResultadoCanjeFirebase; desdeRegistro: boolean }
  | { tipo: 'verificar-correo'; estado: EstadoNavegacionVerificacion };

// Inicia sesion en Firebase con correo o Google de forma independiente y canjea el ID token.
// Con el correo sin verificar envia el enlace (salvo reenvio reciente < 10 min en login) y lleva a
// "Verifica tu correo" sin silenciar un fallo de envio.
export function useAccesoFirebase() {
  const { entrar } = useSesion();
  const navegar = useNavigate();

  const [googleOcupado, setGoogleOcupado] = useState(false);
  const [errorGoogle, setErrorGoogle] = useState<unknown>(null);
  const esperandoPopupRef = useRef(false);
  const intentoGoogleRef = useRef(0);
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  // T8.67: Firebase tarda varios segundos en emitir popup-closed-by-user; al recuperar el foco de
  // la pestaña liberamos el botón de Google enseguida. Si luego llega un éxito tardío se procesa.
  useEffect(() => {
    const alVolverFoco = () => {
      if (!esperandoPopupRef.current) return;
      esperandoPopupRef.current = false;
      if (montadoRef.current) setGoogleOcupado(false);
    };
    window.addEventListener('focus', alVolverFoco);
    return () => window.removeEventListener('focus', alVolverFoco);
  }, []);

  const mutacionCorreo = useMutation<ResultadoAccesoCorreo, unknown, SolicitudAccesoFirebase>({
    mutationFn: async (solicitud) => {
      const iniciar = typeof solicitud === 'function' ? solicitud : solicitud.iniciar;
      const aceptar = typeof solicitud === 'function' ? undefined : solicitud.aceptarTerminos;
      const desdeRegistro =
        typeof solicitud === 'function' ? false : solicitud.desdeRegistro === true;
      const nombreRegistro = typeof solicitud === 'function' ? undefined : solicitud.nombreRegistro;

      if (!desdeRegistro) limpiarOrigenRegistro();
      const usuario = await iniciar();
      try {
        const datos = await canjear(usuario, false, aceptar);
        return { tipo: 'sesion', datos, desdeRegistro };
      } catch (error) {
        if (esCorreoNoVerificado(error)) {
          const { envio, ultimoEnvioEn } = await prepararVerificacionInicial(
            usuario,
            desdeRegistro,
          );
          return {
            tipo: 'verificar-correo',
            estado: {
              aceptarTerminos: aceptar === true,
              desdeRegistro,
              ...(nombreRegistro !== undefined ? { nombreRegistro } : {}),
              envio,
              ultimoEnvioEn,
            },
          };
        }
        throw error;
      }
    },
    onMutate: () => {
      setErrorGoogle(null);
    },
    onSuccess: (resultado) => {
      if (resultado.tipo === 'verificar-correo') {
        if (resultado.estado.desdeRegistro) marcarOrigenRegistro();
        void navegar(RUTA_VERIFICAR_CORREO, { state: resultado.estado });
        return;
      }
      if (resultado.desdeRegistro) marcarOrigenRegistro();
      else limpiarOrigenRegistro();
      entrar(resultado.datos);
    },
  });

  const iniciarConGoogle = useCallback(
    (iniciar: () => Promise<User>, opciones: OpcionesGoogle = {}) => {
      if (googleOcupado) return;
      const desdeRegistro = opciones.desdeRegistro === true;
      if (!desdeRegistro) limpiarOrigenRegistro();
      const intento = ++intentoGoogleRef.current;
      setErrorGoogle(null);
      mutacionCorreo.reset();
      esperandoPopupRef.current = true;
      setGoogleOcupado(true);

      void (async () => {
        try {
          const usuario = await iniciar();
          esperandoPopupRef.current = false;
          if (!montadoRef.current) return;
          setGoogleOcupado(true);
          try {
            const resultado = await canjear(usuario, false);
            if (montadoRef.current) {
              if (desdeRegistro) marcarOrigenRegistro();
              else limpiarOrigenRegistro();
              setGoogleOcupado(false);
              entrar(resultado);
            }
          } catch (error) {
            if (esCorreoNoVerificado(error)) {
              const { envio, ultimoEnvioEn } = await prepararVerificacionInicial(
                usuario,
                desdeRegistro,
              );
              if (montadoRef.current) {
                if (desdeRegistro) marcarOrigenRegistro();
                setGoogleOcupado(false);
                const estado: EstadoNavegacionVerificacion = {
                  aceptarTerminos: false,
                  desdeRegistro,
                  envio,
                  ultimoEnvioEn,
                };
                void navegar(RUTA_VERIFICAR_CORREO, { state: estado });
              }
              return;
            }
            if (montadoRef.current) {
              setGoogleOcupado(false);
              setErrorGoogle(error);
            }
          }
        } catch (error) {
          if (intento === intentoGoogleRef.current) {
            esperandoPopupRef.current = false;
            if (montadoRef.current) setGoogleOcupado(false);
          }
          if (esPopupCancelado(error)) return;
          if (montadoRef.current && intento === intentoGoogleRef.current) {
            setErrorGoogle(error);
          }
        }
      })();
    },
    [entrar, googleOcupado, mutacionCorreo, navegar],
  );

  const errorCorreoVisible =
    mutacionCorreo.isError && !esCorreoNoVerificado(mutacionCorreo.error)
      ? mutacionCorreo.error
      : null;
  const errorGoogleVisible =
    errorGoogle !== null && !esCorreoNoVerificado(errorGoogle) && !esPopupCancelado(errorGoogle)
      ? errorGoogle
      : null;

  const limpiarErrorCorreo = useCallback(() => {
    mutacionCorreo.reset();
  }, [mutacionCorreo]);

  return {
    correoPendiente: mutacionCorreo.isPending,
    googleOcupado,
    errorCorreoVisible,
    errorVisible: errorCorreoVisible ?? errorGoogleVisible,
    limpiarErrorCorreo,
    entrarConCorreo: (solicitud: SolicitudAccesoFirebase) => mutacionCorreo.mutate(solicitud),
    entrarConGoogle: iniciarConGoogle,
  };
}
