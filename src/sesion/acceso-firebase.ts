// Acceso con Firebase (D-40, AUT-01, AUT-02, E4B.P T8.67): Firebase identifica, el ID token se
// canjea en POST /autenticacion/firebase por la sesion de la API (D-12) y la de Firebase se cierra.
// Google corre en un canal independiente del formulario de correo: mientras el popup está abierto,
// correo sigue usable; al volver el foco a la pestaña el botón de Google se habilita enseguida;
// cerrar o cancelar el popup no muestra error y un éxito tardío se procesa con normalidad.
import { useMutation } from '@tanstack/react-query';
import type { User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { canjearFirebase } from '@/api/autenticacion';
import { ErrorApi } from '@/api/cliente';
import type { DatosSesionFirebase } from '@/api/contrato';
import { cerrarFirebase, enviarVerificacion } from '@/firebase/acceso';
import { codigoFirebase } from '@/textos/errores';

import type { MetodoAcceso } from './almacen-sesion';
import { DISPOSITIVO, useSesion } from './proveedor-sesion';

export const RUTA_VERIFICAR_CORREO = '/verificar-correo';

const CODIGOS_POPUP_CANCELADO = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

export function esCorreoNoVerificado(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO';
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

export type ResultadoCanjeFirebase = DatosSesionFirebase & {
  metodoAcceso: MetodoAcceso | null;
};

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
    const datos = await canjearFirebase({
      idToken,
      dispositivo: DISPOSITIVO,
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

export type SolicitudAccesoFirebase =
  (() => Promise<User>) | { iniciar: () => Promise<User>; aceptarTerminos?: boolean };

// Inicia sesion en Firebase con correo o Google de forma independiente y canjea el ID token.
// Con el correo sin verificar envia el enlace y lleva a "Verifica tu correo".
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

  const mutacionCorreo = useMutation({
    mutationFn: async (solicitud: SolicitudAccesoFirebase) => {
      const iniciar = typeof solicitud === 'function' ? solicitud : solicitud.iniciar;
      const aceptar = typeof solicitud === 'function' ? undefined : solicitud.aceptarTerminos;
      const usuario = await iniciar();
      try {
        return await canjear(usuario, false, aceptar);
      } catch (error) {
        if (esCorreoNoVerificado(error)) await enviarVerificacion(usuario).catch(() => undefined);
        throw error;
      }
    },
    onMutate: () => {
      setErrorGoogle(null);
    },
    onSuccess: entrar,
    onError: (error, solicitud) => {
      if (esCorreoNoVerificado(error)) {
        const aceptarTerminos =
          typeof solicitud === 'function' ? false : solicitud.aceptarTerminos === true;
        void navegar(RUTA_VERIFICAR_CORREO, { state: { aceptarTerminos } });
      }
    },
  });

  const iniciarConGoogle = useCallback(
    (iniciar: () => Promise<User>) => {
      if (googleOcupado) return;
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
              setGoogleOcupado(false);
              entrar(resultado);
            }
          } catch (error) {
            if (esCorreoNoVerificado(error)) {
              await enviarVerificacion(usuario).catch(() => undefined);
              if (montadoRef.current) {
                setGoogleOcupado(false);
                void navegar(RUTA_VERIFICAR_CORREO, { state: { aceptarTerminos: false } });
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
