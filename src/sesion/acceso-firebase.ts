// Acceso con Firebase (D-40, AUT-01, AUT-02): Firebase identifica, el ID token se canjea en
// POST /autenticacion/firebase por la sesion de la API (D-12) y la de Firebase se cierra. Con el correo
// sin verificar, la de Firebase sigue abierta (en memoria) para "Verifica tu correo".
import { useMutation } from '@tanstack/react-query';
import type { User } from 'firebase/auth';
import { useNavigate } from 'react-router';

import { canjearFirebase } from '@/api/autenticacion';
import { ErrorApi } from '@/api/cliente';
import type { DatosSesionFirebase } from '@/api/contrato';
import { cerrarFirebase, enviarVerificacion } from '@/firebase/acceso';

import type { MetodoAcceso } from './almacen-sesion';
import { DISPOSITIVO, useSesion } from './proveedor-sesion';

export const RUTA_VERIFICAR_CORREO = '/verificar-correo';

export function esCorreoNoVerificado(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO';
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

// Inicia sesion en Firebase con `iniciar` y canjea. Con el correo sin verificar envia el enlace y lleva
// a "Verifica tu correo"; si el envio falla, alli se puede reenviar.
export function useAccesoFirebase() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  return useMutation({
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
    onSuccess: entrar,
    onError: (error, solicitud) => {
      if (esCorreoNoVerificado(error)) {
        const aceptarTerminos =
          typeof solicitud === 'function' ? false : solicitud.aceptarTerminos === true;
        void navegar(RUTA_VERIFICAR_CORREO, { state: { aceptarTerminos } });
      }
    },
  });
}
