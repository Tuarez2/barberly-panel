import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { crearApiFalsa, errorApi, json, sinRed } from '@/pruebas/api-falsa';
import { sendPasswordResetEmail } from '@/pruebas/firebase-falso';
import { renderizarPanel } from '@/pruebas/renderizar';

const ENVIADO =
  'Si hay una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva.';

async function enviar(correo = 'Ana@Correo.com') {
  await screen.findByRole('heading', { name: 'Recupera tu contraseña' });
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: correo } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
}

describe('Recuperar la contraseña via API propia (AUT-07, D-40, D-81)', () => {
  it('valida el correo antes de llamar a la API', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/recuperar-clave');

    await enviar('no-es-correo');

    expect(await screen.findByText('Escribe un correo válido')).toBeInTheDocument();
    expect(api.fetch).not.toHaveBeenCalled();
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('AUT-07, D-81: llama a POST /autenticacion/recuperar-clave con el correo normalizado y no usa sendPasswordResetEmail', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/recuperar-clave', () =>
      json({ datos: { enviado: true } }, 202),
    );
    renderizarPanel('/recuperar-clave');

    await enviar();

    expect(await screen.findByText(ENVIADO)).toBeInTheDocument();
    expect(api.solicitudes('POST /autenticacion/recuperar-clave')[0]?.cuerpo).toEqual({
      correo: 'ana@correo.com',
    });
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('AUT-07: ante errores distintos de red o límite muestra el mismo mensaje neutro', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/recuperar-clave', () => errorApi('INTERNO', 500));
    renderizarPanel('/recuperar-clave');

    await enviar();

    expect(await screen.findByText(ENVIADO)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('sin conexión avisa el error', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/recuperar-clave', sinRed);
    renderizarPanel('/recuperar-clave');

    await enviar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No hay conexión. Revisa tu internet e intenta de nuevo.',
    );
    expect(screen.queryByText(ENVIADO)).not.toBeInTheDocument();
  });

  it('con DEMASIADAS_SOLICITUDES (429) avisa que espere', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/recuperar-clave', () =>
      errorApi('DEMASIADAS_SOLICITUDES', 429),
    );
    renderizarPanel('/recuperar-clave');

    await enviar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
    );
    expect(screen.queryByText(ENVIADO)).not.toBeInTheDocument();
  });
});
