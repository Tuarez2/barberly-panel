// E4D.AA, T10.114 (ADM-04, D-82, D-109): página pública /b/:barberiaId/barbero/:perfilId (cero
// llamadas a la API ni datos del barbero) y TarjetaQrBarbero (QR local, copiar y descargar PNG).
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import QRCode from 'qrcode';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TarjetaQrBarbero } from '@/componentes/tarjeta-qr-barbero';
import { conSesionGuardada, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';
import { esRutaPublicaSinApi } from '@/sesion/rutas-publicas';
import { origenPublico, urlPublicaBarbero } from '@/utilidades/enlace-qr';

const BARBERIA = '11111111-1111-4111-8111-111111111111';
const PERFIL = '22222222-2222-4222-8222-222222222222';
const ORIGEN = 'https://reservas.barlis.test';
const ENLACE = `${ORIGEN}/b/${BARBERIA}/barbero/${PERFIL}`;

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('T10.114 (D-109): página pública /b/:barberiaId/barbero/:perfilId', () => {
  it('con dos UUID válidos muestra marca, enlace profundo y Google Play sin llamar a la API, aun con sesión del panel guardada', async () => {
    const api = conSesionGuardada(perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]));

    renderizarPanel(`/b/${BARBERIA}/barbero/${PERFIL}`);

    expect(
      await screen.findByRole('heading', { name: 'Reserva tu turno en Barlis' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Barlis' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir en la app' })).toHaveAttribute(
      'href',
      `barlis://barberias/${BARBERIA}/barberos/${PERFIL}`,
    );
    const googlePlay = screen.getByRole('link', { name: 'Descargar en Google Play' });
    expect(googlePlay).toHaveAttribute(
      'href',
      'https://play.google.com/store/apps/details?id=app.barlis',
    );
    expect(googlePlay).toHaveAttribute('rel', 'noopener noreferrer');
    expect(localStorage.getItem('barberly.tokenRenovacion')).not.toBeNull();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['barbería', `/b/no-es-un-uuid/barbero/${PERFIL}`],
    ['perfil', `/b/${BARBERIA}/barbero/no-es-un-uuid`],
    ['ambos', '/b/uno/barbero/otro'],
  ])('con %s inválido muestra el aviso, sin enlaces y sin llamar a la API', async (_caso, ruta) => {
    const api = conSesionGuardada(perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]));

    renderizarPanel(ruta);

    expect(await screen.findByRole('heading', { name: 'Enlace no válido' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Abrir en la app' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Descargar en Google Play' }),
    ).not.toBeInTheDocument();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('respeta VITE_URL_GOOGLE_PLAY y no muestra datos del barbero', async () => {
    vi.stubEnv('VITE_URL_GOOGLE_PLAY', 'https://play.google.com/store/apps/details?id=app.beta');
    const fetchEspia = vi.spyOn(globalThis, 'fetch');
    renderizarPanel(`/b/${BARBERIA}/barbero/${PERFIL}`);

    expect(await screen.findByRole('link', { name: 'Descargar en Google Play' })).toHaveAttribute(
      'href',
      'https://play.google.com/store/apps/details?id=app.beta',
    );
    expect(document.body).not.toHaveTextContent(PERFIL);
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it('con la ruta en mayúsculas (/B/…) tampoco llama a la API aunque haya sesión guardada', async () => {
    const api = conSesionGuardada(perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]));

    renderizarPanel(`/B/${BARBERIA}/barbero/${PERFIL}`);

    expect(await screen.findByRole('link', { name: 'Abrir en la app' })).toBeInTheDocument();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('la ruta de la barbería tampoco llama a la API con una sesión guardada', async () => {
    const api = conSesionGuardada(perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]));
    renderizarPanel(`/b/${BARBERIA}`);
    expect(await screen.findByRole('link', { name: 'Abrir en la app' })).toHaveAttribute(
      'href',
      `barlis://barberias/${BARBERIA}`,
    );
    expect(api.fetch).not.toHaveBeenCalled();
  });
});

describe('T10.114 (D-109): origen público y enlace', () => {
  it('solo /b y sus subrutas omiten recuperar la sesión', () => {
    expect(esRutaPublicaSinApi(`/b/${BARBERIA}/barbero/${PERFIL}`)).toBe(true);
    expect(esRutaPublicaSinApi(`/b/${BARBERIA}`)).toBe(true);
    expect(esRutaPublicaSinApi(`/B/${BARBERIA}/barbero/${PERFIL}`)).toBe(true);
    expect(esRutaPublicaSinApi('/barberia')).toBe(false);
    expect(esRutaPublicaSinApi('/equipo')).toBe(false);
    expect(esRutaPublicaSinApi('/')).toBe(false);
  });

  it('acepta solo http(s) y devuelve el origen sin ruta ni barra final', () => {
    expect(origenPublico('https://reservas.barlis.test/')).toBe(ORIGEN);
    expect(origenPublico('  https://reservas.barlis.test/panel  ')).toBe(ORIGEN);
    expect(origenPublico('http://localhost:5173')).toBe('http://localhost:5173');
    expect(origenPublico(undefined)).toBeNull();
    expect(origenPublico('')).toBeNull();
    expect(origenPublico('reservas.barlis.test')).toBeNull();
    expect(origenPublico('javascript:alert(1)')).toBeNull();
    expect(urlPublicaBarbero(ORIGEN, BARBERIA, PERFIL)).toBe(ENLACE);
  });
});

describe('T10.114 (D-109): TarjetaQrBarbero', () => {
  function montar() {
    return render(
      <TarjetaQrBarbero barberiaId={BARBERIA} perfilId={PERFIL} nombreBarbero="Mateo Ríos" />,
    );
  }

  it('genera el QR con ambos UUID, copia el enlace y descarga el PNG sin llamar a la API', async () => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', `${ORIGEN}/`);
    const fetchEspia = vi.spyOn(globalThis, 'fetch');
    const generar = vi
      .spyOn(QRCode, 'toDataURL')
      .mockResolvedValue('data:image/png;base64,AAAA' as never);
    const escribir = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: escribir },
      configurable: true,
    });
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    montar();

    const imagen = await screen.findByTestId('imagen-qr-barbero');
    expect(imagen).toHaveAttribute('alt', 'Código QR para reservar con Mateo Ríos');
    expect(generar).toHaveBeenCalledWith(ENLACE, expect.objectContaining({ width: 256 }));
    expect(screen.getByTestId('enlace-publico-barbero')).toHaveTextContent(ENLACE);

    fireEvent.click(screen.getByTestId('boton-copiar-enlace-barbero'));
    await waitFor(() => expect(escribir).toHaveBeenCalledWith(ENLACE));
    expect(await screen.findByRole('button', { name: 'Enlace copiado' })).toBeInTheDocument();

    let nombreDescarga = '';
    clic.mockImplementation(function (this: HTMLAnchorElement) {
      nombreDescarga = this.download;
    });
    fireEvent.click(screen.getByTestId('boton-descargar-qr-barbero'));
    await waitFor(() => expect(clic).toHaveBeenCalledTimes(1));
    expect(generar).toHaveBeenCalledWith(
      ENLACE,
      expect.objectContaining({ width: 1024, errorCorrectionLevel: 'H' }),
    );
    expect(nombreDescarga).toBe('qr-barlis-mateo-rios.png');
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it('el QR se genera con el enlace del barbero y entrega una imagen PNG', async () => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', ORIGEN);
    const generar = vi.spyOn(QRCode, 'toDataURL');
    montar();

    expect(await screen.findByTestId('imagen-qr-barbero')).toHaveAttribute(
      'src',
      expect.stringMatching(/^data:image\/png;base64,/),
    );
    expect(generar.mock.calls[0]?.[0]).toBe(ENLACE);
  });

  it('avisa si no se pudo copiar', async () => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', ORIGEN);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denegado')) },
      configurable: true,
    });
    montar();

    fireEvent.click(await screen.findByTestId('boton-copiar-enlace-barbero'));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos copiar el enlace');
  });

  it.each([
    ['ausente', ''],
    ['sin protocolo', 'reservas.barlis.test'],
    ['con otro protocolo', 'ftp://reservas.barlis.test'],
  ])('con la base %s avisa y no ofrece QR, copia ni descarga', async (_caso, valor) => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', valor);
    const generar = vi.spyOn(QRCode, 'toDataURL');
    montar();

    expect(await screen.findByTestId('aviso-sin-base-publica')).toHaveTextContent(
      'VITE_URL_BASE_PUBLICA',
    );
    expect(screen.queryByTestId('imagen-qr-barbero')).not.toBeInTheDocument();
    expect(screen.queryByTestId('boton-copiar-enlace-barbero')).not.toBeInTheDocument();
    expect(screen.queryByTestId('boton-descargar-qr-barbero')).not.toBeInTheDocument();
    expect(generar).not.toHaveBeenCalled();
  });
});
