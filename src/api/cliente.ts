// Cliente HTTP unico del panel (D-10): solo habla con la API, bajo /api/v1, y convierte el sobre de
// error del contrato en ErrorApi. La sesion (D-12, T1.19) se conecta con configurarCliente: el token
// de acceso vive en memoria en quien lo provee; aqui nunca se guarda. Ante TOKEN_VENCIDO hay una sola
// renovacion a la vez y las solicitudes que llegan mientras tanto esperan esa misma (D-17).
import type { RespuestaError, RespuestaExito } from './contrato';

export const PREFIJO_API = '/api/v1';

// Se lee al usar: Vite la inserta al compilar y las pruebas la fijan con vi.stubEnv.
export function urlApi(): string | undefined {
  const url: string | undefined = import.meta.env.VITE_URL_API;
  return url?.replace(/\/+$/, '');
}

// Completa rutas relativas de la API (/api/v1/almacen/...) con el origen de VITE_URL_API y deja
// pasar URLs absolutas (http/https, como S3 o R2).
export function urlArchivo(url: string): string;
export function urlArchivo(url: string | null | undefined): string | null;
export function urlArchivo(url: string | null | undefined): string | null {
  if (url === null || url === undefined) return null;
  if (!url.startsWith('/') || url.startsWith('//')) return url;
  const base = urlApi();
  if (!base) return url;
  try {
    return `${new URL(base).origin}${url}`;
  } catch {
    return url;
  }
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
  // D-149: true unicamente en las tres rutas /autenticacion/panel/* para enviar la cookie HttpOnly.
  conCredenciales?: boolean;
  // D-149: exige HTTP 204 exacto (cualquier otra respuesta se trata como error).
  esperar204?: boolean;
  senal?: AbortSignal;
  // 'archivo': la respuesta correcta se devuelve como Blob (bytes intactos, p. ej. el BOM de un CSV)
  // con el nombre de Content-Disposition; los errores siguen llegando como JSON.
  formato?: 'json' | 'archivo';
}

export interface ArchivoDescargado {
  contenido: Blob;
  nombreArchivo: string | null;
}

function nombreDeDisposicion(valor: string | null): string | null {
  const nombre = /filename="([^"]+)"/.exec(valor ?? '')?.[1];
  return nombre ?? null;
}

export interface ConfiguracionCliente {
  // Devuelve el token de acceso en memoria, o null si no hay sesion.
  obtenerTokenAcceso?: () => string | null;
  // Renueva la sesion ante TOKEN_VENCIDO; true si se puede repetir la solicitud (T1.19). Falla
  // (rechaza) ante un error de red o del servidor: la sesion local se conserva.
  renovarSesion?: () => Promise<boolean>;
  // D-12: la sesion ya no sirve (AUTENTICACION_REQUERIDA o renovacion rechazada); quien la guarda
  // la borra.
  alSesionInvalida?: () => void;
  // D-53, RN-CTA-A: la API respondio TERMINOS_PENDIENTES (403); quien provee la sesion recarga el
  // perfil para redirigir a "Aceptar terminos" sin borrar la sesion ni mostrar el error en pantalla.
  alTerminosPendientes?: () => void;
  // D-153 (T10.350): una ruta /barberias/:id/... respondio 404 NO_ENCONTRADO (p. ej. cerrada o
  // transferida desde otra pestana u otro dueno); quien provee la sesion recarga el perfil una vez.
  alBarberiaNoEncontrada?: (barberiaId: string) => void;
}

let configuracion: ConfiguracionCliente = {};

let renovacionEnCurso: Promise<boolean> | null = null;

export function configurarCliente(nueva: ConfiguracionCliente): void {
  configuracion = nueva;
}

// D-17: una sola renovacion a la vez. Quien la pide mientras otra esta en curso recibe la misma
// promesa; asi el token de renovacion rotado no se usa dos veces.
export function renovarSesion(): Promise<boolean> {
  const renovar = configuracion.renovarSesion;
  if (!renovar) return Promise.resolve(false);
  renovacionEnCurso ??= renovar().finally(() => {
    renovacionEnCurso = null;
  });
  return renovacionEnCurso;
}

function esSobreError(cuerpo: unknown): cuerpo is RespuestaError {
  const error = (cuerpo as RespuestaError | null)?.error;
  return typeof error?.codigo === 'string';
}

async function enviar<T>(ruta: string, opciones: OpcionesPedido): Promise<RespuestaExito<T>> {
  const base = urlApi();
  if (!base) throw new Error('Falta VITE_URL_API');

  // ADM-01: un FormData (multipart) va tal cual; el navegador pone su Content-Type con el boundary.
  const multipart = opciones.cuerpo instanceof FormData;
  const cabeceras: Record<string, string> = {
    Accept: opciones.formato === 'archivo' ? '*/*' : 'application/json',
  };
  if (opciones.cuerpo !== undefined && !multipart) cabeceras['Content-Type'] = 'application/json';
  const token = opciones.autenticado ? configuracion.obtenerTokenAcceso?.() : null;
  if (token) cabeceras.Authorization = `Bearer ${token}`;

  let respuesta: Response;
  try {
    respuesta = await fetch(`${base}${PREFIJO_API}${ruta}`, {
      method: opciones.metodo ?? 'GET',
      headers: cabeceras,
      ...(opciones.conCredenciales ? { credentials: 'include' as const } : {}),
      body: multipart
        ? (opciones.cuerpo as FormData)
        : opciones.cuerpo === undefined
          ? undefined
          : JSON.stringify(opciones.cuerpo),
      signal: opciones.senal,
    });
  } catch (error) {
    // Una cancelacion (TanStack Query al desmontar) no es un error de red.
    if (opciones.senal?.aborted) throw error;
    throw new ErrorApi('SIN_CONEXION', 0, 'Sin conexión');
  }
  if (respuesta.status === 204) return { datos: undefined as T };
  if (opciones.esperar204) {
    const cuerpo: unknown = await respuesta.json().catch(() => null);
    if (esSobreError(cuerpo)) {
      const { codigo, mensaje, detalles } = cuerpo.error;
      throw new ErrorApi(codigo, respuesta.status, mensaje, detalles);
    }
    throw new ErrorApi('INTERNO', respuesta.status, '');
  }
  if (opciones.formato === 'archivo' && respuesta.ok) {
    const archivo: ArchivoDescargado = {
      contenido: await respuesta.blob(),
      nombreArchivo: nombreDeDisposicion(respuesta.headers.get('Content-Disposition')),
    };
    return { datos: archivo as T };
  }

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

async function enviarRenovando<T>(
  ruta: string,
  opciones: OpcionesPedido,
): Promise<RespuestaExito<T>> {
  try {
    return await enviar<T>(ruta, opciones);
  } catch (error) {
    const vencido = error instanceof ErrorApi && error.codigo === 'TOKEN_VENCIDO';
    if (!opciones.autenticado || !vencido || !configuracion.renovarSesion) throw error;
    if (!(await renovarSesion())) {
      configuracion.alSesionInvalida?.();
      throw error;
    }
    return enviar<T>(ruta, opciones);
  }
}

const PATRON_BARBERIA_ACTIVA = /^\/barberias\/([0-9a-f-]{36})(?:\/(?!reabrir(?:$|[/?]))|$|[?])/i;

export async function pedir<T>(
  ruta: string,
  opciones: OpcionesPedido = {},
): Promise<RespuestaExito<T>> {
  try {
    return await enviarRenovando<T>(ruta, opciones);
  } catch (error) {
    // D-12: solo AUTENTICACION_REQUERIDA en una solicitud autenticada invalida la sesion local
    // (p. ej., usuario desactivado, D-05); un error de red o un 500 no la borran.
    const rechazada = error instanceof ErrorApi && error.codigo === 'AUTENTICACION_REQUERIDA';
    if (opciones.autenticado && rechazada) configuracion.alSesionInvalida?.();
    // D-53: TERMINOS_PENDIENTES no cierra sesion; avisa para redirigir a "Aceptar terminos".
    const terminosPendientes = error instanceof ErrorApi && error.codigo === 'TERMINOS_PENDIENTES';
    if (opciones.autenticado && terminosPendientes) configuracion.alTerminosPendientes?.();
    // D-153: 404 en una ruta de barberia puede significar cierre o transferencia en otra pestana.
    if (
      opciones.autenticado &&
      error instanceof ErrorApi &&
      error.http === 404 &&
      error.codigo === 'NO_ENCONTRADO'
    ) {
      const coincidencia = PATRON_BARBERIA_ACTIVA.exec(ruta);
      if (coincidencia?.[1]) {
        configuracion.alBarberiaNoEncontrada?.(coincidencia[1].toLowerCase());
      }
    }
    throw error;
  }
}
