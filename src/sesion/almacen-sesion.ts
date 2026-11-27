// Tokens de la sesion del panel (D-12, AUT-04). El de acceso dura 15 minutos y vive solo en memoria:
// nunca en localStorage, sessionStorage ni cookies. El de renovacion vive en localStorage.
import { ErrorApi } from '@/api/cliente';
import { renovar } from '@/api/autenticacion';
import { esquemaTokenSesion } from '@/api/contrato';

export const CLAVE_RENOVACION = 'barberly.tokenRenovacion';

let tokenAcceso: string | null = null;

// localStorage puede no estar disponible (navegacion privada estricta): se trata como vacio.
function leer(): string | null {
  try {
    return localStorage.getItem(CLAVE_RENOVACION);
  } catch {
    return null;
  }
}

export const almacenSesion = {
  tokenAcceso: (): string | null => tokenAcceso,
  tokenRenovacion: leer,
  guardar(tokens: { tokenAcceso: string; tokenRenovacion: string }): void {
    tokenAcceso = tokens.tokenAcceso;
    try {
      localStorage.setItem(CLAVE_RENOVACION, tokens.tokenRenovacion);
    } catch {
      // Sin localStorage la sesion dura lo que la pestana.
    }
  },
  limpiar(): void {
    tokenAcceso = null;
    try {
      localStorage.removeItem(CLAVE_RENOVACION);
    } catch {
      // Nada que borrar.
    }
  },
};

// AUT-04, D-02, D-17: true si hay tokens nuevos; false si no hay sesion o la API la rechazo
// (AUTENTICACION_REQUERIDA), y entonces se borra la local. Ante un error de red o un 500 rechaza
// sin borrar nada: la sesion sigue guardada para reintentar.
export function renovarTokens(): Promise<boolean> {
  return renovarCon(almacenSesion.tokenRenovacion(), true);
}

async function renovarCon(
  tokenRenovacion: string | null,
  puedeReintentar: boolean,
): Promise<boolean> {
  if (!tokenRenovacion) return false;
  // Un valor que no puede ser un token (editado a mano) no se envia: no hay sesion que recuperar.
  if (!esquemaTokenSesion.safeParse({ tokenRenovacion }).success) {
    almacenSesion.limpiar();
    return false;
  }
  try {
    almacenSesion.guardar(await renovar(tokenRenovacion));
    return true;
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === 'AUTENTICACION_REQUERIDA') {
      // Otra pestana pudo renovar a la vez y rotar el token (D-17): si localStorage ya tiene otro,
      // no se borra el de la ganadora y se reintenta una vez con ese.
      const actual = almacenSesion.tokenRenovacion();
      if (actual && actual !== tokenRenovacion && puedeReintentar) {
        return renovarCon(actual, false);
      }
      almacenSesion.limpiar();
      return false;
    }
    throw error;
  }
}
