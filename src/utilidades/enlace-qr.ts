// Enlaces públicos y nombres de archivo de los QR (D-82, D-109).
import { z } from 'zod';

const esquemaUuid = z.uuid();

// El mismo UUID si es válido; null si no.
export function uuidValido(valor: string | undefined): string | null {
  return valor && esquemaUuid.safeParse(valor).success ? valor : null;
}

// Origen público configurado en VITE_URL_BASE_PUBLICA, sin ruta ni barra final. null si falta o no
// es una dirección http(s) válida: en ese caso no se ofrece ningún enlace.
export function origenPublico(configurado: string | undefined): string | null {
  const texto = configurado?.trim();
  if (!texto) return null;
  try {
    const url = new URL(texto);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function urlPublicaBarbero(origen: string, barberiaId: string, perfilId: string): string {
  return `${origen}/b/${encodeURIComponent(barberiaId)}/barbero/${encodeURIComponent(perfilId)}`;
}

export function nombreArchivoQr(nombre: string, respaldo: string): string {
  const limpio = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `qr-barlis-${limpio || respaldo}.png`;
}
