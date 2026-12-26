// Nombre corto y legible del dispositivo del panel (E4D.BQ, D-154, T10.353, ajuste 7).
// Solo navegador y sistema ("Chrome en Linux"), sin versión ni user agent completo, sin librerías.
// Si no se reconoce, devuelve "Navegador en computadora" o "Navegador en teléfono".
import type { ClienteSesion } from '@/api/contrato';

interface PistasNavegador {
  userAgent?: string;
  maxTouchPoints?: number;
  esMovilPorPista?: boolean;
}

function detectarNavegador(ua: string): string | null {
  if (/\b(?:Edg|EdgA|EdgiOS)\//i.test(ua)) return 'Edge';
  if (/\b(?:OPR|Opera)\//i.test(ua)) return 'Opera';
  if (/\b(?:Firefox|FxiOS)\//i.test(ua)) return 'Firefox';
  if (/\b(?:CriOS|Chrome)\//i.test(ua)) return 'Chrome';
  if (/\bSafari\//i.test(ua)) return 'Safari';
  return null;
}

function detectarSistema(ua: string, maxTouchPoints: number): string | null {
  if (/\biPhone\b/i.test(ua)) return 'iPhone';
  if (/\biPad\b/i.test(ua)) return 'iPad';
  if (/\bMacintosh\b/i.test(ua) && maxTouchPoints > 1) return 'iPad';
  if (/\bAndroid\b/i.test(ua)) return 'Android';
  if (/\bWindows\b/i.test(ua)) return 'Windows';
  if (/\b(?:Macintosh|Mac OS X)\b/i.test(ua)) return 'macOS';
  if (/\bCrOS\b/i.test(ua)) return 'ChromeOS';
  if (/\bLinux\b/i.test(ua)) return 'Linux';
  return null;
}

function esTelefono(ua: string, pistaMovil?: boolean): boolean {
  if (pistaMovil === true) return true;
  if (/\biPhone\b|\biPod\b/i.test(ua)) return true;
  if (/\bAndroid\b/i.test(ua) && /\bMobile\b/i.test(ua)) return true;
  return /\bMobi\b/i.test(ua);
}

export function nombreDispositivoDesde(pistas: PistasNavegador): string {
  const ua = pistas.userAgent ?? '';
  const movil = esTelefono(ua, pistas.esMovilPorPista);
  const navegador = detectarNavegador(ua);
  const sistema = detectarSistema(ua, pistas.maxTouchPoints ?? 0);

  if (navegador && sistema) return `${navegador} en ${sistema}`;
  if (navegador) return `${navegador} en ${movil ? 'teléfono' : 'computadora'}`;
  return movil ? 'Navegador en teléfono' : 'Navegador en computadora';
}

export function nombreDispositivoActual(): string {
  if (typeof navigator === 'undefined') return 'Navegador en computadora';
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  return nombreDispositivoDesde({
    userAgent: nav.userAgent,
    maxTouchPoints: nav.maxTouchPoints ?? 0,
    esMovilPorPista: nav.userAgentData?.mobile,
  });
}

// D-154: sesiones antiguas enviaban "panel web"; se muestran como "Panel web".
export function etiquetaDispositivo(dispositivo: string | null, cliente: ClienteSesion): string {
  const limpio = dispositivo?.trim() ?? '';
  if (!limpio || limpio.toLowerCase() === 'panel web') {
    return cliente === 'PANEL' ? 'Panel web' : 'App de Barlis';
  }
  return limpio;
}
