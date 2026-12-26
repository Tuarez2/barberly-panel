import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  conSesionGuardada,
  crearApiFalsa,
  errorApi,
  json,
  membresia,
  perfilCon,
  usuario,
} from '@/pruebas/api-falsa';
import {
  crearUsuarioFalso,
  deleteUser,
  firebaseFalso,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
} from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { almacenSesion, CLAVE_METODO_ACCESO } from '@/sesion/almacen-sesion';

const propietario = perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]);

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

describe('Editar perfil (AUT-05)', () => {
  it('guarda las redes del propietario para la barbería activa y publica solo al activar el interruptor', async () => {
    const api = conSesionGuardada(propietario);
    const ruta = `/barberias/${propietario.membresias[0]!.barberia.id}/mis-redes`;
    const enlaces = { instagram: 'https://instagram.com/cortefino' };
    api.responder(`GET ${ruta}`, () => json({ datos: { enlaces: {}, publicar: false } }));
    api.responder(`PUT ${ruta}`, () => json({ datos: { enlaces, publicar: true } }));
    renderizarPanel('/perfil');
    fireEvent.click(await screen.findByRole('link', { name: 'Redes sociales' }));
    const publicar = await screen.findByRole('switch', {
      name: 'Mostrar mis redes en la ficha de mi barbería',
    });
    expect(publicar).not.toBeChecked();
    escribir('Instagram', enlaces.instagram);
    fireEvent.click(publicar);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(await screen.findByText('Redes sociales guardadas')).toBeInTheDocument();
    expect(api.solicitudes(`PUT ${ruta}`)[0]?.cuerpo).toEqual({ enlaces, publicar: true });
  });

  it('AUT-05: desde / abre Editar perfil con sus datos y envia el telefono normalizado', async () => {
    const api = conSesionGuardada(propietario, { ...propietario, telefono: '+593991234568' });
    api.responder('PATCH /usuarios/yo', () =>
      json({ datos: { ...usuario, telefono: '+593991234568' } }),
    );
    const { enrutador } = renderizarPanel('/');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('link', { name: 'Perfil' }));
    await screen.findByRole('heading', { name: 'Editar perfil' });
    expect(rutaActual(enrutador)).toBe('/perfil');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();

    escribir('Teléfono', '099 123 4568');
    const barra = screen.getByRole('region', { name: 'Tienes cambios sin guardar' });
    fireEvent.click(within(barra).getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Tus datos se actualizaron.')).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')[0]?.cuerpo).toEqual({
      nombre: 'Ana Pérez',
      telefono: '+593991234568',
    });
    expect(screen.getByLabelText('Teléfono')).toHaveValue('0991234568');
    expect(api.solicitudes('GET /usuarios/yo')).toHaveLength(2);
  });

  it('AUT-05: valida nombre y telefono con las reglas del registro', async () => {
    const api = conSesionGuardada(propietario);
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Editar perfil' });
    escribir('Nombre', 'A');
    escribir('Teléfono', '12');
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    expect(await screen.findByText('Usa entre 2 y 50 caracteres')).toBeInTheDocument();
    expect(
      screen.getByText('Escribe tu celular: 10 dígitos, empezando por 09'),
    ).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a /perfil', async () => {
    conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: '¿Cómo usas Barlis?' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });

  it('muestra el correo en solo lectura y gestiona la foto de perfil con urlArchivo', async () => {
    const conFoto = {
      ...propietario,
      urlFoto: '/api/v1/almacen/usuarios/ana.jpg?firma=ok',
    };
    const api = conSesionGuardada(propietario, conFoto, propietario);
    api.responder('PUT /usuarios/yo/foto', () =>
      json({ datos: { urlFoto: '/api/v1/almacen/usuarios/ana.jpg?firma=ok' } }),
    );
    api.responder('DELETE /usuarios/yo/foto', () => new Response(null, { status: 204 }));
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Editar perfil' });
    const campoCorreo = screen.getByLabelText('Correo');
    expect(campoCorreo).toHaveValue('ana@correo.com');
    expect(campoCorreo).toHaveAttribute('readonly');

    const entradaFoto = screen.getByLabelText('Elegir foto de perfil');
    fireEvent.change(entradaFoto, {
      target: { files: [new File(['pdf'], 'doc.pdf', { type: 'application/pdf' })] },
    });
    expect(
      await screen.findByText('Elige una imagen JPEG o PNG de hasta 5 MB.'),
    ).toBeInTheDocument();
    expect(api.solicitudes('PUT /usuarios/yo/foto')).toHaveLength(0);

    fireEvent.change(entradaFoto, {
      target: { files: [new File(['img'], 'foto.jpg', { type: 'image/jpeg' })] },
    });
    const imagen = await screen.findByRole('img', { name: 'Foto de perfil de Ana Pérez' });
    expect(imagen.getAttribute('src')).toMatch(/\/api\/v1\/almacen\/usuarios\/ana\.jpg\?firma=ok$/);
    expect(api.solicitudes('PUT /usuarios/yo/foto')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Quitar foto' }));
    const confirmar = await screen.findByRole('alertdialog');
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Quitar foto' }));
    await waitFor(() => expect(api.solicitudes('DELETE /usuarios/yo/foto')).toHaveLength(1));
  });
});

describe('Cambiar contraseña en /perfil (D-56)', () => {
  it('oculta la sección cuando la sesión guardada es de Google para ese usuario', async () => {
    conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'google');
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Editar perfil' });
    expect(screen.queryByRole('heading', { name: 'Cambiar contraseña' })).not.toBeInTheDocument();
  });

  it('reautentica en Firebase, actualiza la contraseña, pide idToken forzado antes de cerrar Firebase y cierra las demás sesiones (D-149)', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'correo');
    const usuarioFb = crearUsuarioFalso({ tokens: ['id-token-tras-cambio'] });
    firebaseFalso.entregar(usuarioFb);
    api.responder(
      'POST /usuarios/yo/sesiones/cerrar-otras',
      () => new Response(null, { status: 204 }),
    );
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', 'ClaveVieja1');
    escribir('Nueva contraseña', 'ClaveNueva2');
    escribir('Confirmar nueva contraseña', 'ClaveNueva2');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

    expect(
      await screen.findAllByText(
        'Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.',
      ),
    ).not.toHaveLength(0);
    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      firebaseFalso.auth,
      'ana@correo.com',
      'ClaveVieja1',
    );
    expect(updatePassword).toHaveBeenCalledWith(usuarioFb, 'ClaveNueva2');
    expect(usuarioFb.getIdToken).toHaveBeenCalledWith(true);
    expect(updatePassword.mock.invocationCallOrder[0]).toBeLessThan(
      usuarioFb.getIdToken.mock.invocationCallOrder[0]!,
    );
    expect(usuarioFb.getIdToken.mock.invocationCallOrder[0]).toBeLessThan(
      signOut.mock.invocationCallOrder[0]!,
    );
    expect(signOut).toHaveBeenCalled();
    expect(firebaseFalso.auth.currentUser).toBeNull();
    expect(api.solicitudes('POST /usuarios/yo/sesiones/cerrar-otras')).toHaveLength(1);
    expect(api.solicitudes('POST /usuarios/yo/sesiones/cerrar-otras')[0]?.cuerpo).toEqual({
      idToken: 'id-token-tras-cambio',
    });
    expect(JSON.stringify(localStorage)).not.toContain('ClaveVieja1');
    expect(JSON.stringify(localStorage)).not.toContain('ClaveNueva2');
  });

  it('D-149 (ajuste 6): si falla el cierre de otras sesiones avisa sin mentir y Reintentar repite solo el cierre con Firebase ya cerrado', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'correo');
    const usuarioFb = crearUsuarioFalso({ tokens: ['id-token-reintento'] });
    firebaseFalso.entregar(usuarioFb);
    api.responder(
      'POST /usuarios/yo/sesiones/cerrar-otras',
      () => errorApi('INTERNO', 500),
      () => new Response(null, { status: 204 }),
    );
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', 'ClaveVieja1');
    escribir('Nueva contraseña', 'ClaveNueva2');
    escribir('Confirmar nueva contraseña', 'ClaveNueva2');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña se actualizó, pero no pudimos cerrar tu sesión en los demás dispositivos.',
    );
    expect(
      screen.queryByText('Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.'),
    ).not.toBeInTheDocument();
    expect(firebaseFalso.auth.currentUser).toBeNull();
    expect(updatePassword).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(
      await screen.findAllByText(
        'Contraseña actualizada. Cerramos tu sesión en los demás dispositivos.',
      ),
    ).not.toHaveLength(0);
    expect(updatePassword).toHaveBeenCalledTimes(1);
    expect(signInWithEmailAndPassword).toHaveBeenCalledTimes(1);
    expect(api.solicitudes('POST /usuarios/yo/sesiones/cerrar-otras')).toHaveLength(2);
    expect(api.solicitudes('POST /usuarios/yo/sesiones/cerrar-otras')[1]?.cuerpo).toEqual({
      idToken: 'id-token-reintento',
    });
  });

  it('D-149 (ajuste 6): si el idToken ya no es reciente al reintentar, muestra un mensaje claro', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'correo');
    api.responder(
      'POST /usuarios/yo/sesiones/cerrar-otras',
      () => errorApi('INTERNO', 500),
      () => errorApi('REAUTENTICACION_REQUERIDA', 401),
    );
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', 'ClaveVieja1');
    escribir('Nueva contraseña', 'ClaveNueva2');
    escribir('Confirmar nueva contraseña', 'ClaveNueva2');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña se actualizó, pero tu confirmación venció antes de cerrar las demás sesiones. Para cerrarlas, cambia tu contraseña otra vez.',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  });

  it('D-149 (retoque): si la contraseña cambió pero no hay idToken para reintentar, indica cambiarla otra vez', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'correo');
    const usuarioFb = crearUsuarioFalso();
    usuarioFb.getIdToken.mockRejectedValueOnce(new Error('network-error'));
    firebaseFalso.entregar(usuarioFb);
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', 'ClaveVieja1');
    escribir('Nueva contraseña', 'ClaveNueva2');
    escribir('Confirmar nueva contraseña', 'ClaveNueva2');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu contraseña se actualizó, pero no pudimos cerrar tu sesión en los demás dispositivos. Para cerrarlas, cambia tu contraseña otra vez.',
    );
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(api.solicitudes('POST /usuarios/yo/sesiones/cerrar-otras')).toHaveLength(0);
  });

  it('tipo desconocido (sesión previa): muestra la sección y da mensaje claro si la cuenta es de Google', async () => {
    conSesionGuardada(propietario);
    firebaseFalso.entregar(crearUsuarioFalso({ proveedores: ['google.com'] }));
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', 'ClaveVieja1');
    escribir('Nueva contraseña', 'ClaveNueva2');
    escribir('Confirmar nueva contraseña', 'ClaveNueva2');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta cuenta usa inicio de sesión con Google. Administra tu contraseña desde tu cuenta de Google.',
    );
    expect(updatePassword).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalled();
  });

  it('tipo desconocido con credencial rechazada: orienta sobre Google en lugar de error genérico', async () => {
    conSesionGuardada(propietario);
    firebaseFalso.fallar('iniciar', 'auth/invalid-credential');
    renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Cambiar contraseña' });
    escribir('Contraseña actual', 'ClaveVieja1');
    escribir('Nueva contraseña', 'ClaveNueva2');
    escribir('Confirmar nueva contraseña', 'ClaveNueva2');
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar contraseña' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos validar tu contraseña actual. Si entraste con Google, administra tu contraseña desde tu cuenta de Google.',
    );
  });
});

describe('Eliminar cuenta en /perfil (D-56, RNF-22)', () => {
  it('reautentica, llama a DELETE /usuarios/yo, borra sesión local y lleva a /iniciar-sesion', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'correo');
    api.responder('DELETE /usuarios/yo', () => new Response(null, { status: 204 }));
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/perfil');

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar mi cuenta' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Eliminar cuenta' });

    fireEvent.change(within(dialogo).getByLabelText('Escribe ELIMINAR para confirmar'), {
      target: { value: 'ELIMINAR' },
    });
    fireEvent.change(within(dialogo).getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'MiClave123' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar mi cuenta' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();
    expect(api.solicitudes('DELETE /usuarios/yo')[0]?.cuerpo).toEqual({
      confirmacion: 'ELIMINAR',
      idToken: 'id-token-firebase',
    });
    expect(deleteUser).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalled();
    expect(almacenSesion.tieneIndicioSesion()).toBe(false);
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });

  it('D-147 (T10.330): al eliminar la cuenta, un 401 en cerrar-sesion no muestra mensaje de sesión cerrada', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'correo');
    api.responder('DELETE /usuarios/yo', () => new Response(null, { status: 204 }));
    api.responder('POST /autenticacion/panel/cerrar-sesion', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );
    const { enrutador } = renderizarPanel('/perfil');

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar mi cuenta' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Eliminar cuenta' });

    fireEvent.change(within(dialogo).getByLabelText('Escribe ELIMINAR para confirmar'), {
      target: { value: 'ELIMINAR' },
    });
    fireEvent.change(within(dialogo).getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'MiClave123' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Eliminar mi cuenta' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.queryByText('Tu sesión se cerró. Entra de nuevo.')).not.toBeInTheDocument();
  });

  it('PROPIETARIO_CON_BARBERIA_ACTIVA muestra el motivo en español y no cierra la sesión', async () => {
    const api = conSesionGuardada(propietario);
    almacenSesion.guardarMetodoAcceso(propietario.id, 'google');
    api.responder('DELETE /usuarios/yo', () => errorApi('PROPIETARIO_CON_BARBERIA_ACTIVA', 409));
    const { enrutador } = renderizarPanel('/perfil');

    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar mi cuenta' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Eliminar cuenta' });

    fireEvent.change(within(dialogo).getByLabelText('Escribe ELIMINAR para confirmar'), {
      target: { value: 'ELIMINAR' },
    });
    fireEvent.click(
      within(dialogo).getByRole('button', { name: 'Confirmar con Google y eliminar' }),
    );

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'Eres propietario de una barbería activa. Primero cierra la barbería o transfiere su propiedad desde Barbería.',
    );
    expect(
      within(dialogo).getByRole('link', { name: 'Cerrar o transferir la barbería' }),
    ).toHaveAttribute('href', '/barberia/propiedad');
    expect(signInWithPopup).toHaveBeenCalledTimes(1);
    expect(deleteUser).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalled();
    expect(almacenSesion.tieneIndicioSesion()).toBe(true);
    expect(rutaActual(enrutador)).toBe('/perfil');
  });
});

describe('Cambiar contraseña retirado (AUT-06, D-40)', () => {
  it('D-40: / ya no ofrece cambiar la contraseña y /perfil/clave es una ruta desconocida (404)', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/perfil/clave');

    expect(await screen.findByText('No encontramos esta página.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/perfil/clave');
    expect(screen.queryByRole('link', { name: 'Cambiar contraseña' })).not.toBeInTheDocument();
  });
});

describe('Completa tu perfil (D-40, AUT-05)', () => {
  const incompleto = { ...propietario, telefono: null, perfilCompleto: false };

  it('D-40: con perfilCompleto falso ninguna ruta de administracion se abre', async () => {
    const api = conSesionGuardada(incompleto);
    const { enrutador } = renderizarPanel('/perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');
    expect(screen.getByLabelText('Teléfono')).toHaveValue('');
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('D-40: pide nombre y telefono, los guarda con PATCH /usuarios/yo y entra', async () => {
    const api = conSesionGuardada(incompleto, propietario);
    api.responder('PATCH /usuarios/yo', () => json({ datos: usuario }));
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    escribir('Teléfono', '099 123 4567');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    const [solicitud] = api.solicitudes('PATCH /usuarios/yo');
    expect(solicitud?.cuerpo).toEqual({ nombre: 'Ana Pérez', telefono: '+593991234567' });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
  });

  it('D-40: el telefono es obligatorio y se valida antes de enviar', async () => {
    const api = conSesionGuardada(incompleto);
    renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    escribir('Nombre', 'A');
    escribir('Teléfono', '12');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByText('Usa entre 2 y 50 caracteres')).toBeInTheDocument();
    expect(
      screen.getByText('Escribe tu celular: 10 dígitos, empezando por 09'),
    ).toBeInTheDocument();
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('D-40: DATOS_INVALIDOS de la API se muestra junto al campo y sigue en la pantalla', async () => {
    const api = conSesionGuardada(incompleto);
    api.responder('PATCH /usuarios/yo', () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'telefono', mensaje: 'Escribe tu celular: 10 dígitos, empezando por 09' },
      ]),
    );
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    escribir('Teléfono', '0991234567');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByLabelText('Teléfono')).toHaveAttribute('aria-invalid', 'true');
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
  });

  it('D-40: con el perfil completo, /completar-perfil lleva a /', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it.each([' cliente ', 'USUARIO'])(
    'T8.31: el nombre por defecto "%s" no se precarga y el nombre es obligatorio',
    async (nombrePorDefecto) => {
      const api = conSesionGuardada({ ...incompleto, nombre: nombrePorDefecto });
      renderizarPanel('/completar-perfil');

      await screen.findByRole('heading', { name: 'Completa tu perfil' });
      expect(screen.getByLabelText('Nombre')).toHaveValue('');
      escribir('Teléfono', '0991234567');
      fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

      expect(await screen.findByText('Escribe tu nombre')).toBeInTheDocument();
      expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
    },
  );

  it('T8.31: un nombre real se mantiene en el campo', async () => {
    conSesionGuardada({ ...incompleto, nombre: 'Clientela Ruiz' });
    renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Completa tu perfil' });
    expect(screen.getByLabelText('Nombre')).toHaveValue('Clientela Ruiz');
  });

  it('sin sesion, /completar-perfil lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/completar-perfil');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });
});

describe('D-139: celular en el perfil', () => {
  const incompleto = { ...propietario, telefono: null, perfilCompleto: false };
  const VARIANTES = [
    '0991234567',
    '991234567',
    '593991234567',
    '+593991234567',
    '5930991234567',
    '+5930991234567',
    '00593991234567',
    '(099) 123-4567',
    '+593 99 123 4567',
  ];

  it.each(VARIANTES)('Completa tu perfil: %s pegado queda 0991234567', async (variante) => {
    conSesionGuardada(incompleto);
    renderizarPanel('/completar-perfil');
    await screen.findByRole('heading', { name: 'Completa tu perfil' });

    escribir('Teléfono', variante);
    expect(screen.getByLabelText('Teléfono')).toHaveValue('0991234567');
    // Borrar un digito no lo vuelve a armar.
    escribir('Teléfono', '099123456');
    expect(screen.getByLabelText('Teléfono')).toHaveValue('099123456');
  });

  it('Editar perfil: se ve como 09 y limpia lo pegado', async () => {
    conSesionGuardada({ ...propietario, telefono: '+593981111222' });
    renderizarPanel('/perfil');

    const campo = await screen.findByLabelText('Teléfono');
    expect(campo).toHaveValue('0981111222');
    escribir('Teléfono', '+593 99 123 4567');
    expect(campo).toHaveValue('0991234567');
  });
});
