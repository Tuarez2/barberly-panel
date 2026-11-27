// Cliente HTTP unico del panel (D-10): solo habla con la API, bajo /api/v1, y convierte el sobre de
// error del contrato en ErrorApi. La sesion (D-12, T1.19) se conecta con configurarCliente: el token
// de acceso vive en memoria en quien lo provee; aqui nunca se guarda.
import type { RespuestaError, RespuestaExito } from './contrato';

export const PREFIJO_API = '/api/v1';

// Se lee al usar: Vite la inserta al compilar y las pruebas la fijan con vi.stubEnv.
export function urlApi(): string | undefined {
  const url: string | undefined = import.meta.env.VITE_URL_API;
  return url?.replace(/\/+$/, '');
}

export class ErrorApi extends Error {
  constructor(
    public codigo: string,
    public http: number,
    mensaje: string,
    public detalles?: unknown,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

export interface OpcionesPedido {
  metodo?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  cuerpo?: unknown;
  autenticado?: boolean;
  senal?: AbortSignal;
}

export interface ConfiguracionCliente {
  // Devuelve el token de acceso en memoria, o null si no hay sesion.
  obtenerTokenAcceso?: () => string | null;
  // Renueva la sesion ante TOKEN_VENCIDO; true si se puede repetir la solicitud (T1.19).
  renovarSesion?: () => Promise<boolean>;
}

let configuracion: ConfiguracionCliente = {};

export function configurarCliente(nueva: ConfiguracionCliente): void {
  configuracion = nueva;
}

function esSobreError(cuerpo: unknown): cuerpo is RespuestaError {
  const error = (cuerpo as RespuestaError | null)?.error;
  return typeof error?.codigo === 'string';
}

async function enviar<T>(ruta: string, opciones: OpcionesPedido): Promise<RespuestaExito<T>> {
  const base = urlApi();
  if (!base) throw new Error('Falta VITE_URL_API');

  const cabeceras: Record<string, string> = { Accept: 'application/json' };
  if (opciones.cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  const token = opciones.autenticado ? configuracion.obtenerTokenAcceso?.() : null;
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  let respuesta: Response;
  try {
    respuesta = await fetch(`${base}${PREFIJO_API}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: cabeceras,
      body: opciones.cuerpo === undefined ? undefined : JSON.stringify(opciones.cuerpo),
      signal: opciones.senal,
    });
  } catch (error) {
    // Una cancelacion (TanStack Query al desmontar) no es un error de red.
    if (opciones.senal?.aborted) throw error;
    throw new ErrorApi('SIN_CONEXION', 0, 'Sin conexión');
  }
  if (respuesta.status === 204) return { datos: undefined as T };

  const cuerpo: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    if (esSobreError(cuerpo)) {
      const { codigo, mensaje, detalles } = cuerpo.error;
      throw new ErrorApi(codigo, respuesta.status, mensaje, detalles);
    }
    throw new ErrorApi('INTERNO', respuesta.status, '');
  }
  return cuerpo as RespuestaExito<T>;
}

export async function pedir<T>(
  ruta: string,
  opciones: OpcionesPedido = {},
): Promise<RespuestaExito<T>> {
  try {
    return await enviar<T>(ruta, opciones);
  } catch (error) {
    const vencido = error instanceof ErrorApi && error.codigo === 'TOKEN_VENCIDO';
    const renovar = configuracion.renovarSesion;
    if (!opciones.autenticado || !vencido || !renovar) throw error;
    if (!(await renovar())) throw error;
    return enviar<T>(ruta, opciones);
  }
}
