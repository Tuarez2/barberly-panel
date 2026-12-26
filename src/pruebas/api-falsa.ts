// API falsa para las pruebas: responde por "METODO /ruta" (sin /api/v1). Cada respuesta encolada se
// usa una vez; la ultima se repite. Una clave con consulta ("METODO /ruta?a=1") tiene prioridad
// cuando la URL trae esos parametros con esos valores (p. ej. los bloqueos PENDIENTE, D-80).
import { vi } from 'vitest';

export interface Solicitud {
  cuerpo: unknown;
  autorizacion: string | undefined;
  contentType: string | undefined;
  credenciales: RequestCredentials | undefined;
  senal: AbortSignal | undefined;
}

type Manejador = (solicitud: Solicitud) => Response | Promise<Response>;

export function json(cuerpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function errorApi(codigo: string, status: number, detalles?: unknown): Response {
  return json({ error: { codigo, mensaje: codigo, detalles } }, status);
}

export function sinRed(): never {
  throw new TypeError('Failed to fetch');
}

export function crearApiFalsa() {
  const manejadores = new Map<string, Manejador[]>();
  const solicitudes = new Map<string, Solicitud[]>();
  const orden: string[] = [];

  const fetchFalso = vi.fn<typeof fetch>(async (entrada, init) => {
    const url = new URL(String(entrada));
    const ruta = url.pathname.replace(/^\/api\/v1/, '');
    const base = `${init?.method ?? 'GET'} ${ruta}`;
    const conConsulta = [...manejadores.keys()].find((registrada) => {
      if (!registrada.startsWith(`${base}?`)) return false;
      const pedidos = new URLSearchParams(registrada.slice(base.length + 1));
      return [...pedidos].every(([nombre, valor]) => url.searchParams.get(nombre) === valor);
    });
    const clave = conConsulta ?? base;
    const cabeceras = (init?.headers ?? {}) as Record<string, string>;
    const solicitud: Solicitud = {
      cuerpo:
        typeof init?.body === 'string'
          ? JSON.parse(init.body)
          : init?.body instanceof FormData
            ? init.body
            : undefined,
      autorizacion: cabeceras.Authorization,
      contentType: cabeceras['Content-Type'],
      credenciales: init?.credentials,
      senal: init?.signal ?? undefined,
    };
    orden.push(clave);
    solicitudes.set(clave, [...(solicitudes.get(clave) ?? []), solicitud]);
    const cola = manejadores.get(clave);
    const manejador = cola && cola.length > 1 ? cola.shift() : cola?.[0];
    if (!manejador) throw new Error(`Sin respuesta falsa para ${clave}`);
    return manejador(solicitud);
  });

  vi.stubEnv('VITE_URL_API', 'http://api.prueba');
  vi.stubGlobal('fetch', fetchFalso);

  return {
    fetch: fetchFalso,
    orden,
    responder(clave: string, ...respuestas: Manejador[]) {
      manejadores.set(clave, respuestas);
    },
    solicitudes: (clave: string): Solicitud[] => solicitudes.get(clave) ?? [],
  };
}

export const usuario = {
  id: '6f1c2a40-0000-4000-8000-000000000001',
  nombre: 'Ana Pérez',
  correo: 'ana@correo.com',
  telefono: '+593991234567',
};

export function perfil(roles: ('PROPIETARIO' | 'BARBERO')[]) {
  return {
    ...usuario,
    perfilCompleto: true,
    terminosVigentes: true,
    versionTerminosVigente: '2026-12',
    consentimientoIaEn: null,
    membresias: roles.map((rol, indice) => ({
      id: `6f1c2a40-0000-4000-8000-00000000010${indice}`,
      rol,
      barberoId: null,
      puedeEditarHorario: rol === 'BARBERO' ? false : null,
      barberia: { id: `6f1c2a40-0000-4000-8000-00000000020${indice}`, nombre: 'Corte Fino' },
    })),
  };
}

// Tokens de renovacion con la forma real (43 caracteres en base64url).
export const RENOVACION_GUARDADA = 'r'.repeat(43);
export const RENOVACION_NUEVA = 'n'.repeat(43);

// D-40, D-53, D-149: respuesta de POST /autenticacion/panel/firebase (sin tokenRenovacion en el cuerpo).
export function canjeCorrecto(
  perfilCompleto = true,
  tokenAcceso = 'acceso-secreto',
  terminosVigentes = true,
) {
  return () =>
    json({
      datos: {
        usuario: {
          ...usuario,
          telefono: perfilCompleto ? usuario.telefono : null,
          perfilCompleto,
          terminosVigentes,
          versionTerminosVigente: '2026-12',
        },
        tokenAcceso,
      },
    });
}

// Membresia con nombre de barberia propio (AUT-09: se ordenan por nombre).
export function membresia(rol: 'PROPIETARIO' | 'BARBERO', nombre: string, numero: number) {
  const sufijo = String(numero).padStart(2, '0');
  return {
    id: `6f1c2a40-0000-4000-8000-0000000003${sufijo}`,
    rol,
    barberoId: rol === 'BARBERO' ? `6f1c2a40-0000-4000-8000-0000000005${sufijo}` : null,
    puedeEditarHorario: rol === 'BARBERO' ? false : null,
    barberia: { id: `6f1c2a40-0000-4000-8000-0000000004${sufijo}`, nombre },
  };
}

export function perfilCon(membresias: ReturnType<typeof membresia>[]) {
  return {
    ...usuario,
    perfilCompleto: true,
    terminosVigentes: true,
    versionTerminosVigente: '2026-12',
    consentimientoIaEn: null,
    membresias,
  };
}

// Sesion guardada que la API renueva con cookie HttpOnly (D-149); GET /usuarios/yo responde con los
// perfiles en orden (el ultimo se repite).
export function conSesionGuardada(...perfiles: unknown[]) {
  const api = crearApiFalsa();
  localStorage.setItem(
    'barberly.metodoAcceso',
    JSON.stringify({ usuarioId: usuario.id, metodo: null }),
  );
  api.responder('POST /autenticacion/panel/renovar', () =>
    json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
  );
  api.responder('GET /usuarios/yo', ...perfiles.map((datos) => () => json({ datos })));
  api.responder('GET /usuarios/yo/sesiones', () => json({ datos: [] }));
  return api;
}
