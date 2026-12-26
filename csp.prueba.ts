// @vitest-environment node
// E4D.BQ (D-154, T10.354): verifica la CSP y el HTML compilado real de Vite, las cabeceras de
// preview, la omisión con advertencia cuando falta VITE_URL_API y el error ante URL inválida.
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { build } from 'vite';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AUTH_DOMAIN_FIREBASE,
  CABECERAS_SEGURIDAD_PREVIEW,
  construirCsp,
  resolverOrigenApi,
} from './vite.config';

const RAIZ = process.cwd();
const carpetasTemporales: string[] = [];
const urlApiOriginal = process.env.VITE_URL_API;

async function compilarEnTemporal(urlApi: string | undefined): Promise<{
  html: string;
  advertencias: string[];
}> {
  const destino = await mkdtemp(join(tmpdir(), 'barlis-csp-'));
  carpetasTemporales.push(destino);
  const advertencias: string[] = [];
  process.env.VITE_URL_API = urlApi ?? '';

  await build({
    root: RAIZ,
    configFile: join(RAIZ, 'vite.config.ts'),
    logLevel: 'silent',
    customLogger: {
      info: () => undefined,
      warn: (mensaje) => {
        advertencias.push(mensaje);
      },
      warnOnce: (mensaje) => {
        advertencias.push(mensaje);
      },
      error: () => undefined,
      clearScreen: () => undefined,
      hasErrorLogged: () => false,
      hasWarned: false,
    },
    build: {
      outDir: destino,
      emptyOutDir: true,
      minify: false,
      reportCompressedSize: false,
    },
  });

  const html = await readFile(join(destino, 'index.html'), 'utf8');
  return { html, advertencias };
}

afterEach(async () => {
  if (urlApiOriginal === undefined) delete process.env.VITE_URL_API;
  else process.env.VITE_URL_API = urlApiOriginal;
  vi.restoreAllMocks();
  while (carpetasTemporales.length > 0) {
    const carpeta = carpetasTemporales.pop()!;
    await rm(carpeta, { recursive: true, force: true });
  }
});

describe('T10.354 (D-154): Política de contenido (CSP) y cabeceras del panel', () => {
  it('compila con VITE_URL_API usando solo el origen, charset primero, CSP justo después y ningún script en línea', async () => {
    const { html, advertencias } = await compilarEnTemporal('https://api.barlis.ec/api/v1/');

    // Orden en <head>: <meta charset> en los primeros 1024 bytes, CSP justo después y antes de scripts/links.
    const indiceCharset = html.search(/<meta\s+charset=["']?utf-8["']?\s*\/?>/i);
    const coincidenciaCsp =
      /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/?>/i.exec(html);
    expect(indiceCharset).toBeGreaterThan(-1);
    expect(coincidenciaCsp).not.toBeNull();
    const indiceCsp = coincidenciaCsp!.index;
    expect(indiceCsp).toBeGreaterThan(indiceCharset);

    // Nada entre charset y CSP salvo espacios, y el cierre de charset entra en los primeros 1024 bytes UTF-8.
    const finCharset = indiceCharset + html.slice(indiceCharset).indexOf('>') + 1;
    expect(Buffer.byteLength(html.slice(0, finCharset), 'utf8')).toBeLessThanOrEqual(1024);
    expect(html.slice(finCharset, indiceCsp).trim()).toBe('');

    const indicePrimerScript = html.search(/<script\b/i);
    const indicePrimerLink = html.search(/<link\b/i);
    expect(indiceCsp).toBeLessThan(indicePrimerScript);
    expect(indiceCsp).toBeLessThan(indicePrimerLink);

    // Directivas estrictas y solo el origen exacto de la API (sin /api/v1/ ni barra final).
    const csp = coincidenciaCsp![1]!;
    expect(csp).toBe(construirCsp('https://api.barlis.ec'));
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' https://apis.google.com");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).toContain(
      "img-src 'self' data: blob: https://api.barlis.ec https://tile.openstreetmap.org",
    );
    expect(csp).toContain("font-src 'self' data:");
    expect(csp).toContain(
      "connect-src 'self' https://api.barlis.ec https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    );
    expect(csp).toContain(`frame-src https://${AUTH_DOMAIN_FIREBASE}`);
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");

    // Nunca unsafe-inline/unsafe-eval en scripts, ni gstatic, ni accounts.google.com, ni comodines, ni rutas en origen.
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('gstatic.com');
    expect(csp).not.toContain('accounts.google.com');
    expect(csp).not.toContain('*');
    expect(csp).not.toContain('/api/v1');
    expect(csp).not.toContain('frame-ancestors');
    expect(advertencias.some((a) => a.includes('VITE_URL_API'))).toBe(false);

    // Ningún script en línea en el HTML compilado (todo <script> debe tener src="..." y cuerpo vacío).
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const [, atributos, cuerpo] of scripts) {
      expect(atributos).toMatch(/\bsrc=/i);
      expect(cuerpo?.trim()).toBe('');
    }
  }, 30_000);

  it('ajuste 2: sin VITE_URL_API compila en verde, advierte y omite el origen de la API sin usar localhost', async () => {
    const { html, advertencias } = await compilarEnTemporal('');
    const coincidenciaCsp =
      /<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"\s*\/?>/i.exec(html);
    expect(coincidenciaCsp).not.toBeNull();
    const csp = coincidenciaCsp![1]!;
    expect(csp).toBe(construirCsp(null));
    expect(csp).not.toContain('localhost');
    expect(csp).toContain("img-src 'self' data: blob: https://tile.openstreetmap.org");
    expect(csp).toContain(
      "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    );
    expect(advertencias.some((a) => a.includes('VITE_URL_API'))).toBe(true);
  }, 30_000);

  it('ajuste 2: falla si VITE_URL_API existe pero no es una URL http(s) válida', () => {
    expect(() => resolverOrigenApi('no-es-url')).toThrow(/VITE_URL_API/);
    expect(() => resolverOrigenApi('javascript:alert(1)')).toThrow(/VITE_URL_API/);
    expect(() => resolverOrigenApi('ftp://api.barlis.ec')).toThrow(/VITE_URL_API/);
    expect(() => resolverOrigenApi('data:text/html,hi')).toThrow(/VITE_URL_API/);
    expect(() => resolverOrigenApi('https://user:pass@api.barlis.ec')).toThrow(/VITE_URL_API/);
    expect(() => resolverOrigenApi("https://api.barlis.ec/v1; script-src 'unsafe-inline'")).toThrow(
      /VITE_URL_API/,
    );
    expect(() => resolverOrigenApi('https://api.\nbarlis.ec')).toThrow(/VITE_URL_API/);
    expect(() => resolverOrigenApi('https://api.barlis.ec foo')).toThrow(/VITE_URL_API/);
    expect(resolverOrigenApi('https://api.barlis.ec:8443/api/v1/')).toBe(
      'https://api.barlis.ec:8443',
    );
    expect(resolverOrigenApi(undefined)).toBeNull();
  });

  it('mantiene AUTH_DOMAIN_FIREBASE sincronizado con src/firebase/config.ts', async () => {
    const contenidoFirebase = await readFile(join(RAIZ, 'src/firebase/config.ts'), 'utf8');
    expect(contenidoFirebase).toContain(`authDomain: '${AUTH_DOMAIN_FIREBASE}'`);
  });

  it('define las cabeceras de seguridad obligatorias en preview.headers', () => {
    expect(CABECERAS_SEGURIDAD_PREVIEW['Content-Security-Policy']).toBe("frame-ancestors 'none'");
    expect(CABECERAS_SEGURIDAD_PREVIEW['X-Frame-Options']).toBe('DENY');
    expect(CABECERAS_SEGURIDAD_PREVIEW['X-Content-Type-Options']).toBe('nosniff');
    expect(CABECERAS_SEGURIDAD_PREVIEW['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(CABECERAS_SEGURIDAD_PREVIEW['Permissions-Policy']).toContain('geolocation=(self)');
  });
});
