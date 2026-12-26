// Paginas legales publicas, Aceptar terminos, orden en Completa tu perfil y manejo global de
// TERMINOS_PENDIENTES en el panel (T8.7, D-53, RN-CTA-A).
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VERSION_TERMINOS_VIGENTE } from '@/api/contrato';
import {
  conSesionGuardada,
  crearApiFalsa,
  errorApi,
  json,
  membresia,
  perfilCon,
  usuario,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { almacenSesion } from '@/sesion/almacen-sesion';

const propietario = perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]);

describe('Paginas legales publicas (/terminos y /privacidad, D-53)', () => {
  it('muestra /terminos sin sesion con el aviso de borrador y enlace a /privacidad', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/terminos');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Términos de uso' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/BORRADOR: requiere revisión legal/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Leer Política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    );
    expect(rutaActual(enrutador)).toBe('/terminos');
  });

  it('muestra /privacidad sin sesion con contenido LOPDP, aviso de borrador y enlace a /eliminar-cuenta', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/privacidad');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Política de privacidad (LOPDP)' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/BORRADOR: requiere revisión legal/)).toBeInTheDocument();
    expect(screen.getByText(/Ley Orgánica de Protección de Datos Personales/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cómo eliminar tu cuenta' })).toHaveAttribute(
      'href',
      '/eliminar-cuenta',
    );
    expect(
      screen.getByRole('heading', { name: /Clientes registrados por una barbería sin cuenta/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/solo el nombre y el teléfono/)).toBeInTheDocument();
    expect(screen.getByText(/como encargado del tratamiento/)).toBeInTheDocument();
    expect(screen.getByText(/Cómo pedir su eliminación/)).toBeInTheDocument();
    expect(screen.getAllByText('Pendiente de revisión legal').length).toBeGreaterThan(0);
    expect(rutaActual(enrutador)).toBe('/privacidad');
  });

  it('muestra /eliminar-cuenta sin sesion y sin marcadores cuando falta VITE_CORREO_PRIVACIDAD', async () => {
    vi.stubEnv('VITE_CORREO_PRIVACIDAD', '');
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/eliminar-cuenta');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Eliminar tu cuenta' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Escribe la palabra/)).toBeInTheDocument();
    expect(screen.getByText('propietario activo')).toBeInTheDocument();
    expect(screen.getByText(/cerrar la barbería o transferir la propiedad/)).toBeInTheDocument();
    expect(screen.queryByText(/\[privacidad@dominio\.ec\]/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /@/ })).not.toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/eliminar-cuenta');
  });

  it('muestra el correo de contacto en /eliminar-cuenta cuando VITE_CORREO_PRIVACIDAD esta definido', async () => {
    vi.stubEnv('VITE_CORREO_PRIVACIDAD', 'privacidad@barberly.ec');
    crearApiFalsa();
    renderizarPanel('/eliminar-cuenta');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Eliminar tu cuenta' }),
    ).toBeInTheDocument();
    const enlaceCorreo = screen.getByRole('link', { name: 'privacidad@barberly.ec' });
    expect(enlaceCorreo).toHaveAttribute(
      'href',
      expect.stringContaining('mailto:privacidad@barberly.ec'),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('permite abrir /terminos y /privacidad tambien con sesion abierta', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/privacidad');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Política de privacidad (LOPDP)' }),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/privacidad');
  });
});

describe('Aceptar terminos vigentes y guardia de rutas (D-53, RN-CTA-A)', () => {
  const sinTerminos = { ...propietario, terminosVigentes: false };

  it('redirige a /aceptar-terminos cuando terminosVigentes es falso y desbloquea al aceptar', async () => {
    const api = conSesionGuardada(sinTerminos, propietario);
    api.responder('POST /usuarios/yo/aceptar-terminos', () =>
      json({
        datos: {
          terminosAceptadosEn: '2026-12-03T20:00:00.000Z',
          versionTerminos: VERSION_TERMINOS_VIGENTE,
          terminosVigentes: true,
        },
      }),
    );
    const { enrutador } = renderizarPanel('/');

    expect(
      await screen.findByRole('heading', { name: 'Actualizamos nuestros términos' }),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/aceptar-terminos');

    // Sin marcar la casilla muestra error y no llama a la API.
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));
    expect(
      await screen.findByText(
        'Debes aceptar los Términos de uso y la Política de privacidad para continuar.',
      ),
    ).toBeInTheDocument();
    expect(api.solicitudes('POST /usuarios/yo/aceptar-terminos')).toHaveLength(0);

    // Al marcar y enviar acepta y entra al inicio.
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Aceptar y continuar' }));

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(api.solicitudes('POST /usuarios/yo/aceptar-terminos')[0]?.cuerpo).toEqual({
      version: VERSION_TERMINOS_VIGENTE,
    });
  });

  it('manejo global de TERMINOS_PENDIENTES (403): redirige a /aceptar-terminos sin mostrar error ni cerrar sesion', async () => {
    const api = conSesionGuardada(propietario, sinTerminos);
    api.responder('PATCH /usuarios/yo', () => errorApi('TERMINOS_PENDIENTES', 403));
    const { enrutador } = renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Editar perfil' });
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Ana Actualizada' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    expect(
      await screen.findByRole('heading', { name: 'Actualizamos nuestros términos' }),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/aceptar-terminos');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(almacenSesion.tieneIndicioSesion()).toBe(true);
  });
});

describe('Completa tu perfil con terminos pendientes: orden estricto de llamadas (D-53, RN-CTA-A)', () => {
  const incompletoSinTerminos = {
    ...propietario,
    telefono: null,
    perfilCompleto: false,
    terminosVigentes: false,
  };

  it('llama primero a POST /usuarios/yo/aceptar-terminos y despues a PATCH /usuarios/yo', async () => {
    const api = conSesionGuardada(incompletoSinTerminos, propietario);
    api.responder('POST /usuarios/yo/aceptar-terminos', () =>
      json({
        datos: {
          terminosAceptadosEn: '2026-12-03T20:00:00.000Z',
          versionTerminos: VERSION_TERMINOS_VIGENTE,
          terminosVigentes: true,
        },
      }),
    );
    api.responder('PATCH /usuarios/yo', () => json({ datos: usuario }));
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    fireEvent.change(screen.getByLabelText('Teléfono'), { target: { value: '0991234567' } });

    // Sin marcar la casilla no envia ninguna solicitud.
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(
      await screen.findByText(
        'Debes aceptar los Términos de uso y la Política de privacidad para continuar.',
      ),
    ).toBeInTheDocument();
    expect(api.solicitudes('POST /usuarios/yo/aceptar-terminos')).toHaveLength(0);
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);

    // Al marcar la casilla y continuar: aceptar-terminos VA PRIMERO, PATCH /usuarios/yo VA DESPUES.
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');

    const indiceAceptar = api.orden.indexOf('POST /usuarios/yo/aceptar-terminos');
    const indiceEditar = api.orden.indexOf('PATCH /usuarios/yo');
    expect(indiceAceptar).toBeGreaterThan(-1);
    expect(indiceEditar).toBeGreaterThan(indiceAceptar);
  });
});
