import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { crearApiFalsa } from '@/pruebas/api-falsa';
import { firebaseFalso, sendPasswordResetEmail } from '@/pruebas/firebase-falso';
import { renderizarPanel } from '@/pruebas/renderizar';

const ENVIADO =
  'Si hay una cuenta con ese correo, te enviamos un enlace para crear una contraseña nueva.';

async function enviar(correo = 'Ana@Correo.com') {
  await screen.findByRole('heading', { name: 'Recupera tu contraseña' });
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: correo } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));
}

describe('Recuperar la contraseña con Firebase (AUT-07, D-40)', () => {
  it('valida el correo antes de llamar a Firebase', async () => {
    crearApiFalsa();
    renderizarPanel('/recuperar-clave');

    await enviar('no-es-correo');

    expect(await screen.findByText('Escribe un correo válido')).toBeInTheDocument();
    expect(sendPasswordResetEmail).not.toHaveBeenCalled();
  });

  it('AUT-07: Firebase envia el enlace al correo normalizado, sin llamar a la API', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/recuperar-clave');

    await enviar();

    expect(await screen.findByText(ENVIADO)).toBeInTheDocument();
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(firebaseFalso.auth, 'ana@correo.com');
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it.each(['auth/user-not-found', 'auth/invalid-email', 'auth/missing-email'])(
    'AUT-07: con %s muestra el mismo mensaje, sin decir si la cuenta existe',
    async (codigo) => {
      crearApiFalsa();
      firebaseFalso.fallar('sendPasswordResetEmail', codigo);
      renderizarPanel('/recuperar-clave');

      await enviar();

      expect(await screen.findByText(ENVIADO)).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it.each([
    ['auth/network-request-failed', 'No hay conexión. Revisa tu internet e intenta de nuevo.'],
    ['auth/too-many-requests', 'Demasiados intentos. Espera unos minutos e intenta de nuevo.'],
  ])('con %s avisa el error', async (codigo, mensaje) => {
    crearApiFalsa();
    firebaseFalso.fallar('sendPasswordResetEmail', codigo);
    renderizarPanel('/recuperar-clave');

    await enviar();

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
    expect(screen.queryByText(ENVIADO)).not.toBeInTheDocument();
  });
});
