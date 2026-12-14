// E4D.G, T10.32 (ADM-01, PNL-01, D-79, D-82):
// Pruebas de la página pública /b/:barberiaId (sin llamadas a la API ni datos de la barbería,
// estricta con DERCAS) y de TarjetaQrBarberia (generación, copiar enlace y descarga PNG).
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import QRCode from 'qrcode';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TarjetaQrBarberia } from '@/componentes/tarjeta-qr-barberia';
import { renderizarPanel } from '@/pruebas/renderizar';

const ID_VALIDO = '11111111-1111-4111-8111-111111111111';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('T10.32 (D-82): página pública /b/:barberiaId', () => {
  it('muestra marca Barlis, enlace a la app y Google Play sin llamadas a la API ni datos de barbería', async () => {
    const fetchEspia = vi.spyOn(globalThis, 'fetch');

    renderizarPanel(`/b/${ID_VALIDO}`);

    expect(
      await screen.findByRole('heading', { name: 'Reserva tu turno en Barlis' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Barlis' })).toBeInTheDocument();

    const abrirApp = screen.getByRole('link', { name: 'Abrir en la app' });
    expect(abrirApp).toHaveAttribute('href', `barlis://barberias/${ID_VALIDO}`);

    const googlePlay = screen.getByRole('link', { name: 'Descargar en Google Play' });
    expect(googlePlay).toHaveAttribute(
      'href',
      'https://play.google.com/store/apps/details?id=app.barlis',
    );
    expect(googlePlay).toHaveAttribute('target', '_blank');
    expect(googlePlay).toHaveAttribute('rel', 'noopener noreferrer');

    // Estricta con DERCAS: cero llamadas a la API.
    expect(fetchEspia).not.toHaveBeenCalled();
  });

  it('respeta VITE_URL_GOOGLE_PLAY cuando está configurada', async () => {
    vi.stubEnv(
      'VITE_URL_GOOGLE_PLAY',
      'https://play.google.com/store/apps/details?id=app.barlis.beta',
    );
    renderizarPanel(`/b/${ID_VALIDO}`);

    const googlePlay = await screen.findByRole('link', { name: 'Descargar en Google Play' });
    expect(googlePlay).toHaveAttribute(
      'href',
      'https://play.google.com/store/apps/details?id=app.barlis.beta',
    );
  });

  it('muestra aviso claro si barberiaId no es un UUID válido y no arma enlaces rotos', async () => {
    const fetchEspia = vi.spyOn(globalThis, 'fetch');
    renderizarPanel('/b/no-es-un-uuid');

    expect(await screen.findByRole('heading', { name: 'Enlace no válido' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Abrir en la app' })).not.toBeInTheDocument();
    expect(fetchEspia).not.toHaveBeenCalled();
  });
});

describe('T10.32 (D-82): TarjetaQrBarberia en /barberia', () => {
  it('genera el QR, copia el enlace público y descarga el PNG para imprimir', async () => {
    const toDataUrlEspia = vi
      .spyOn(QRCode, 'toDataURL')
      .mockResolvedValue('data:image/png;base64,AAAA' as never);

    const escribirPortapapeles = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: escribirPortapapeles },
      configurable: true,
    });

    const clickAncla = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<TarjetaQrBarberia barberiaId={ID_VALIDO} nombreBarberia="Corte Fino" />);

    const imagen = await screen.findByTestId('imagen-qr-barberia');
    expect(imagen).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    expect(screen.getByTestId('enlace-publico-barberia')).toHaveTextContent(`/b/${ID_VALIDO}`);

    fireEvent.click(screen.getByTestId('boton-copiar-enlace-qr'));
    await waitFor(() => {
      expect(escribirPortapapeles).toHaveBeenCalledWith(expect.stringContaining(`/b/${ID_VALIDO}`));
    });

    fireEvent.click(screen.getByTestId('boton-descargar-qr'));
    await waitFor(() => {
      expect(toDataUrlEspia).toHaveBeenCalledWith(
        expect.stringContaining(`/b/${ID_VALIDO}`),
        expect.objectContaining({ width: 1024, errorCorrectionLevel: 'H' }),
      );
      expect(clickAncla).toHaveBeenCalledTimes(1);
    });
  });
});
