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

import { DISPOSITIVO, useSesion } from './proveedor-sesion';

export const RUTA_VERIFICAR_CORREO = '/verificar-correo';

export function esCorreoNoVerificado(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'CORREO_NO_VERIFICADO';
}

// verificado: la persona dice que ya abrio el enlace; se recarga el usuario y se pide un token nuevo,
// porque el anterior todavia dice email_verified falso.
export async function canjear(usuario: User, verificado = false): Promise<DatosSesionFirebase> {
  try {
    if (verificado) await usuario.reload();
    const idToken = await usuario.getIdToken(verificado);
    const datos = await canjearFirebase({ idToken, dispositivo: DISPOSITIVO });
    await cerrarFirebase();
    return datos;
  } catch (error) {
    // La API respondio que no: la de Firebase ya no sirve. Sin red (de Firebase o de la API) se
    // conserva para reintentar.
    const rechazado = error instanceof ErrorApi && error.codigo !== 'SIN_CONEXION';
    if (rechazado && !esCorreoNoVerificado(error)) await cerrarFirebase();
    throw error;
  }
}

// Inicia sesion en Firebase con `iniciar` y canjea. Con el correo sin verificar envia el enlace y lleva
// a "Verifica tu correo"; si el envio falla, alli se puede reenviar.
export function useAccesoFirebase() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  return useMutation({
    mutationFn: async (iniciar: () => Promise<User>) => {
      const usuario = await iniciar();
      try {
        return await canjear(usuario);
      } catch (error) {
        if (esCorreoNoVerificado(error)) await enviarVerificacion(usuario).catch(() => undefined);
        throw error;
      }
    },
    onSuccess: entrar,
    onError: (error) => {
      if (esCorreoNoVerificado(error)) void navegar(RUTA_VERIFICAR_CORREO);
    },
  });
}
