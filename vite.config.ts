/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// Las pruebas corren siempre en UTC (como el CI) para detectar horas formateadas sin zona horaria.
if (process.env.VITEST) {
  process.env.TZ = 'UTC';
}

// Debe coincidir con src/firebase/config.ts (authDomain).
export const AUTH_DOMAIN_FIREBASE = 'barberly-f9a2b.firebaseapp.com';

// D-154 (T10.354): cabeceras de seguridad que no funcionan en <meta> (frame-ancestors) o complementan
// la CSP en `vite preview`. El hosting en producción debe replicarlas junto con HSTS (ver README).
export const CABECERAS_SEGURIDAD_PREVIEW = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=()',
} as const;

// D-154 (ajuste 2): sin VITE_URL_API no se usa localhost como respaldo; si existe pero no es http(s)
// válida, la compilación falla. Siempre devuelve solo el origen, sin ruta ni barra final.
export function resolverOrigenApi(valorCrudo: string | undefined): string | null {
  const limpio = valorCrudo?.trim() ?? '';
  if (!limpio) return null;
  if (/[\s;,'"]/.test(limpio)) {
    throw new Error(`VITE_URL_API contiene caracteres no permitidos: "${limpio}"`);
  }
  let url: URL;
  try {
    url = new URL(limpio);
  } catch {
    throw new Error(`VITE_URL_API no es una URL válida: "${limpio}"`);
  }
  if (
    (url.protocol !== 'http:' && url.protocol !== 'https:') ||
    !url.hostname ||
    url.username !== '' ||
    url.password !== ''
  ) {
    throw new Error(`VITE_URL_API debe ser una URL http(s) sin credenciales: "${limpio}"`);
  }
  return url.origin;
}

// D-154 (ajuste 1): CSP estricta sin gstatic, sin accounts.google.com, sin authDomain en connect-src
// ni comodines generales. Nunca 'unsafe-inline' ni 'unsafe-eval' en script-src.
export function construirCsp(origenApi: string | null): string {
  const imgSrc = [
    "'self'",
    'data:',
    'blob:',
    ...(origenApi ? [origenApi] : []),
    'https://tile.openstreetmap.org',
  ].join(' ');
  const connectSrc = [
    "'self'",
    ...(origenApi ? [origenApi] : []),
    'https://identitytoolkit.googleapis.com',
    'https://securetoken.googleapis.com',
  ].join(' ');
  return [
    "default-src 'self'",
    "script-src 'self' https://apis.google.com",
    "style-src 'self' 'unsafe-inline'",
    `img-src ${imgSrc}`,
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    `frame-src https://${AUTH_DOMAIN_FIREBASE}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

const PATRON_META_CHARSET = /<meta\s+charset=["']?utf-8["']?\s*\/?>/i;

// D-154 (T10.354, ajuste 3): inyecta la etiqueta meta CSP solo al compilar, justo después de
// <meta charset="UTF-8" /> (charset en los primeros 1024 bytes y CSP antes de scripts y enlaces).
export function pluginCsp(valorUrlApi?: string): Plugin {
  let origenApi: string | null = null;
  let politica = '';

  return {
    name: 'barlis-csp',
    apply: 'build',
    configResolved(config) {
      const env = loadEnv(config.mode, config.root, 'VITE_');
      const cruda =
        valorUrlApi !== undefined
          ? valorUrlApi
          : process.env.VITE_URL_API !== undefined
            ? process.env.VITE_URL_API
            : env.VITE_URL_API;
      origenApi = resolverOrigenApi(cruda);
      politica = construirCsp(origenApi);
    },
    buildStart() {
      if (origenApi === null) {
        this.warn(
          'VITE_URL_API no está definida: la Content-Security-Policy compilada omitirá el origen de la API.',
        );
      }
    },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const coincidencia = PATRON_META_CHARSET.exec(html);
        if (!coincidencia) {
          throw new Error(
            'No se encontró <meta charset="UTF-8" /> en index.html para insertar CSP',
          );
        }
        const etiqueta = `<meta http-equiv="Content-Security-Policy" content="${politica.replaceAll('"', '&quot;')}" />`;
        const indice = coincidencia.index + coincidencia[0].length;
        return `${html.slice(0, indice)}\n    ${etiqueta}${html.slice(indice)}`;
      },
    },
  };
}

// D-10: panel del propietario. El alias @ apunta a src/, igual que en components.json.
export default defineConfig({
  plugins: [react(), tailwindcss(), pluginCsp()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  preview: {
    headers: { ...CABECERAS_SEGURIDAD_PREVIEW },
  },
  test: {
    // Memoria acotada: dos procesos fuera del CI.
    ...(process.env.CI ? {} : { maxWorkers: 2 }),
    environment: 'jsdom',
    include: ['src/**/*.prueba.{ts,tsx}', 'csp.prueba.ts'],
    setupFiles: ['./src/pruebas/configurar-pruebas.ts'],
    // tema.prueba.ts lee estilos.css?raw; sin esto Vitest lo reemplaza por un texto vacio.
    css: { include: [/estilos\.css/] },
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
