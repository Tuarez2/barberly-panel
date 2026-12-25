import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { canjeCorrecto, crearApiFalsa, errorApi, json, perfil, sinRed } from '@/pruebas/api-falsa';
import {
  crearUsuarioFalso,
  ErrorFirebaseFalso,
  firebaseFalso,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_METODO_ACCESO, CLAVE_RENOVACION_HEREDADA } from '@/sesion/almacen-sesion';

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

async function iniciar(correo = 'Ana@Correo.com', clave = 'clave1234') {
  await screen.findByRole('heading', { name: 'Hola de nuevo' });
  escribir('Correo', correo);
  escribir('Contraseña', clave);
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

async function conGoogle() {
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }));
}

function apiPropietario() {
  const api = crearApiFalsa();
  api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
  api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
  return api;
}

describe('Inicio de sesion con Firebase (HU-AUT-02, AUT-02, D-40)', () => {
  it('valida con el contrato antes de llamar a Firebase', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/iniciar-sesion');

    await iniciar('no-es-correo', '');

    expect(await screen.findByText('Escribe un correo válido')).toBeInTheDocument();
    expect(screen.getByText('Escribe tu contraseña')).toBeInTheDocument();
    expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('HU-AUT-02: con correo y contraseña canjea el ID token, cierra Firebase y entra a /', async () => {
    const api = apiPropietario();
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(signInWithEmailAndPassword).toHaveBeenCalledWith(
      firebaseFalso.auth,
      'ana@correo.com',
      'clave1234',
    );
    expect(api.solicitudes('POST /autenticacion/panel/firebase')[0]?.cuerpo).toEqual({
      idToken: 'id-token-firebase',
      dispositivo: 'panel web',
    });
    expect(api.solicitudes('GET /usuarios/yo')[0]?.autorizacion).toBe('Bearer acceso-secreto');
    expect(signOut).toHaveBeenCalled();
    expect(firebaseFalso.auth.currentUser).toBeNull();
  });

  it('D-40: con Google abre la ventana para elegir cuenta y canjea el ID token', async () => {
    const api = apiPropietario();
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await conGoogle();

    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
    const proveedor = signInWithPopup.mock.calls[0]?.[1] as GoogleAuthProvider;
    expect(proveedor).toBeInstanceOf(GoogleAuthProvider);
    expect(proveedor.parametros).toEqual({ prompt: 'select_account' });
    expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(1);
    expect(signOut).toHaveBeenCalled();
  });

  it('D-12, D-149: ni el token de acceso ni el de renovacion aparecen en localStorage, sessionStorage ni cookies', async () => {
    const api = apiPropietario();
    renderizarPanel('/iniciar-sesion');

    await iniciar();
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });

    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
    expect(api.solicitudes('POST /autenticacion/panel/firebase')[0]?.credenciales).toBe('include');
    const guardado = [
      ...Object.keys(localStorage).map((clave) => `${clave}=${localStorage.getItem(clave)}`),
      ...Object.keys(sessionStorage).map((clave) => `${clave}=${sessionStorage.getItem(clave)}`),
      document.cookie,
    ].join('|');
    expect(guardado).not.toContain('acceso-secreto');
    expect(guardado).not.toContain('id-token-firebase');
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO llega a /sin-acceso', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto());
    api.responder('GET /usuarios/yo', () => json({ datos: perfil([]) }));
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(
      await screen.findByRole('heading', { name: 'Este panel es para propietarios' }),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
  });

  it('D-40: con perfilCompleto falso pasa a "Completa tu perfil"', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto(false));
    api.responder('GET /usuarios/yo', () =>
      json({ datos: { ...perfil(['PROPIETARIO']), telefono: null, perfilCompleto: false } }),
    );
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await conGoogle();

    expect(await screen.findByRole('heading', { name: 'Completa tu perfil' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
  });

  it('CORREO_NO_VERIFICADO: solicita el correo a la API, conserva Firebase y pasa a "Verifica tu correo"', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () =>
      errorApi('CORREO_NO_VERIFICADO', 403),
    );
    api.responder(
      'POST /autenticacion/correo-verificacion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('heading', { name: 'Verifica tu correo' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/verificar-correo');
    expect(screen.getByText(/ana@correo\.com/)).toBeInTheDocument();
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(1);
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')[0]?.cuerpo).toEqual({
      idToken: 'id-token-firebase',
    });
    expect(sendEmailVerification).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
  });

  it.each([
    ['auth/invalid-credential', 'Correo o contraseña incorrectos.'],
    ['auth/too-many-requests', 'Demasiados intentos. Espera unos minutos e intenta de nuevo.'],
    ['auth/network-request-failed', 'No hay conexión. Revisa tu internet e intenta de nuevo.'],
  ])('Firebase %s con correo: lo traduce y no canjea', async (codigo, mensaje) => {
    const api = crearApiFalsa();
    firebaseFalso.fallar('iniciar', codigo);
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
    expect(screen.getByLabelText('Correo')).toHaveValue('Ana@Correo.com');
    expect(api.fetch).not.toHaveBeenCalled();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
  });

  it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
    'T8.67: Firebase %s con Google: sale de "Entrando…" sin mensaje de error',
    async (codigo) => {
      const api = crearApiFalsa();
      firebaseFalso.fallar('iniciar', codigo);
      renderizarPanel('/iniciar-sesion');

      await conGoogle();

      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled(),
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(api.fetch).not.toHaveBeenCalled();
    },
  );

  it('T8.67: Firebase auth/popup-blocked con Google: explica que se bloqueó la ventana', async () => {
    const api = crearApiFalsa();
    firebaseFalso.fallar('iniciar', 'auth/popup-blocked');
    renderizarPanel('/iniciar-sesion');

    await conGoogle();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tu navegador bloqueó la ventana de Google. Permite las ventanas emergentes e intenta de nuevo.',
    );
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  describe('T8.67: ventana de Google abierta (Firebase tarda en avisar que se cerró)', () => {
    interface PopupPendiente {
      resolver: () => void;
      rechazar: (codigo: string) => void;
    }

    function popupPendiente(): PopupPendiente {
      let resolver = () => undefined as void;
      let rechazar = (_codigo: string) => undefined as void;
      signInWithPopup.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            resolver = () => {
              const usuario = crearUsuarioFalso({ proveedores: ['google.com'] });
              firebaseFalso.auth.currentUser = usuario;
              resolve({ user: usuario } as never);
            };
            rechazar = (codigo) => reject(new ErrorFirebaseFalso(codigo));
          }),
      );
      return { resolver: () => resolver(), rechazar: (codigo) => rechazar(codigo) };
    }

    it('el formulario de correo sigue usable y solo se desactiva el botón de Google', async () => {
      const api = apiPropietario();
      popupPendiente();
      const { enrutador } = renderizarPanel('/iniciar-sesion');

      await conGoogle();

      expect(screen.getByRole('button', { name: /Continuar con Google|Entrando/ })).toBeDisabled();
      const correo = screen.getByLabelText('Correo');
      const boton = screen.getByRole('button', { name: 'Iniciar sesión' });
      expect(correo).toBeEnabled();
      expect(screen.getByLabelText('Contraseña')).toBeEnabled();
      expect(boton).toBeEnabled();
      expect(screen.queryByText('Entrando…', { selector: 'button' })).toBeNull();

      escribir('Correo', 'ana@correo.com');
      escribir('Contraseña', 'clave1234');
      fireEvent.click(boton);

      expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
      expect(rutaActual(enrutador)).toBe('/resumen');
      expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(1);
    });

    it('al volver el foco a la pestaña el botón de Google queda disponible enseguida', async () => {
      crearApiFalsa();
      popupPendiente();
      renderizarPanel('/iniciar-sesion');

      await conGoogle();
      const google = screen.getByRole('button', { name: /Continuar con Google|Entrando/ });
      expect(google).toBeDisabled();

      act(() => {
        window.dispatchEvent(new Event('focus'));
      });

      expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
    });

    it('si después llega popup-closed-by-user se ignora sin mensaje', async () => {
      const api = crearApiFalsa();
      const popup = popupPendiente();
      renderizarPanel('/iniciar-sesion');

      await conGoogle();
      act(() => {
        window.dispatchEvent(new Event('focus'));
      });
      await act(async () => {
        popup.rechazar('auth/popup-closed-by-user');
      });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
      expect(api.fetch).not.toHaveBeenCalled();
    });

    it('si después llega un éxito tardío se procesa con normalidad', async () => {
      const api = apiPropietario();
      const popup = popupPendiente();
      const { enrutador } = renderizarPanel('/iniciar-sesion');

      await conGoogle();
      act(() => {
        window.dispatchEvent(new Event('focus'));
      });
      await act(async () => {
        popup.resolver();
      });

      expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
      expect(rutaActual(enrutador)).toBe('/resumen');
      expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(1);
    });
  });

  it('DEMASIADAS_SOLICITUDES en el canje: pide esperar y cierra Firebase', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () =>
      errorApi('DEMASIADAS_SOLICITUDES', 429),
    );
    renderizarPanel('/iniciar-sesion');

    await iniciar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
    );
    expect(signOut).toHaveBeenCalled();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
  });

  it('CORREO_REGISTRADO en el canje: pide entrar con el metodo de la primera vez', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () => errorApi('CORREO_REGISTRADO', 409));
    renderizarPanel('/iniciar-sesion');

    await conGoogle();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ese correo ya está vinculado con otra cuenta. Entra con el método que usaste la primera vez.',
    );
  });

  it('sin conexion con la API: lo dice, conserva el formulario y la sesion de Firebase', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', sinRed);
    renderizarPanel('/iniciar-sesion');

    await iniciar();

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No hay conexión'));
    expect(screen.getByLabelText('Correo')).toHaveValue('Ana@Correo.com');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('lleva a /registro y a /recuperar-clave', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/iniciar-sesion');

    fireEvent.click(await screen.findByRole('link', { name: '¿Olvidaste tu contraseña?' }));
    await screen.findByRole('heading', { name: 'Recupera tu contraseña' });
    expect(rutaActual(enrutador)).toBe('/recuperar-clave');

    fireEvent.click(screen.getByRole('link', { name: 'Volver a iniciar sesión' }));
    fireEvent.click(await screen.findByRole('link', { name: 'Crear cuenta' }));
    await screen.findByRole('heading', { name: 'Crea tu cuenta' });
    expect(rutaActual(enrutador)).toBe('/registro');
  });

  it('T8.62, D-147 (T10.327-T10.328): diseño dividido, orden de elementos, cursiva y frase editorial', async () => {
    crearApiFalsa();
    const { container } = renderizarPanel('/iniciar-sesion');
    const titulo = await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(titulo.querySelector('span.italic')).toHaveTextContent('nuevo');

    expect(screen.getByRole('img', { name: 'Barlis' })).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Barlis' })).toHaveLength(1);
    expect(screen.getByTestId('logo-google')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar con Google' }).className).toContain(
      'border-borde-secundario',
    );
    const portada = container.querySelector('img[src="/foto-portada.webp"]');
    expect(portada).toBeInTheDocument();
    expect(portada).toHaveAttribute('alt', '');
    expect(portada).toHaveAttribute('aria-hidden', 'true');
    expect(portada?.parentElement).toHaveClass('portada-acceso');
    expect(portada?.parentElement).not.toHaveAttribute('aria-hidden');
    expect(
      screen.getByText('Tu agenda, tus barberos y tus anticipos en un solo lugar'),
    ).toBeInTheDocument();
    expect(screen.getByText('Panel para barberías')).toBeInTheDocument();
    expect(screen.queryByText(/recordarme/i)).not.toBeInTheDocument();

    const correo = screen.getByLabelText('Correo');
    const clave = screen.getByLabelText('Contraseña');
    const olvide = screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' });
    const botonEntrar = screen.getByRole('button', { name: 'Iniciar sesión' });
    const botonGoogle = screen.getByRole('button', { name: 'Continuar con Google' });
    const enlaceCrear = screen.getByRole('link', { name: 'Crear cuenta' });

    expect(correo).toHaveAttribute('placeholder', 'tucorreo@ejemplo.com');
    expect(clave).toHaveAttribute('placeholder', 'Tu contraseña');

    // Orden exacto en el DOM: Correo → Contraseña → Olvidaste → Entrar → Google → Crear cuenta.
    const ordenados = [correo, clave, olvide, botonEntrar, botonGoogle, enlaceCrear];
    for (let i = 0; i < ordenados.length - 1; i++) {
      const actual = ordenados[i]!;
      const siguiente = ordenados[i + 1]!;
      expect(actual.compareDocumentPosition(siguiente) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }

    expect(clave).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar: Contraseña' }));
    expect(clave).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar: Contraseña' }));
    expect(clave).toHaveAttribute('type', 'password');
    expect(container.querySelector('header .bg-acento')).not.toBeInTheDocument();
  });

  it('D-147 (T10.328): enfoca Correo al abrir solo con puntero fino', async () => {
    crearApiFalsa();
    vi.stubGlobal(
      'matchMedia',
      vi.fn((consulta: string) => ({ matches: consulta === '(pointer: fine)' })),
    );
    renderizarPanel('/iniciar-sesion');
    expect(await screen.findByLabelText('Correo')).toHaveFocus();
  });

  it('D-147 (T10.328): no enfoca Correo con puntero grueso (teléfono)', async () => {
    crearApiFalsa();
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    );
    renderizarPanel('/iniciar-sesion');
    expect(await screen.findByLabelText('Correo')).not.toHaveFocus();
  });

  it('D-147 (T10.328, D-117): con credenciales incorrectas vacía y enfoca Contraseña sin error de vacío, y limpia el aviso al escribir', async () => {
    crearApiFalsa();
    firebaseFalso.fallar('iniciar', 'auth/invalid-credential');
    renderizarPanel('/iniciar-sesion');

    await iniciar('Ana@Correo.com', 'mala1234');

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
    expect(screen.getByLabelText('Correo')).toHaveValue('Ana@Correo.com');
    const clave = screen.getByLabelText('Contraseña');
    expect(clave).toHaveValue('');
    expect(clave).toHaveFocus();
    expect(screen.queryByText('Escribe tu contraseña')).not.toBeInTheDocument();

    fireEvent.change(clave, { target: { value: 'n' } });
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it.each(['auth/network-request-failed', 'auth/too-many-requests'])(
    'D-147 (T10.328): con %s conserva la contraseña escrita',
    async (codigo) => {
      crearApiFalsa();
      firebaseFalso.fallar('iniciar', codigo);
      renderizarPanel('/iniciar-sesion');

      await iniciar('Ana@Correo.com', 'clave1234');

      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.getByLabelText('Correo')).toHaveValue('Ana@Correo.com');
      expect(screen.getByLabelText('Contraseña')).toHaveValue('clave1234');
    },
  );

  it('D-147 (T10.328, D-140): en espera muestra indicador y «Entrando…» sin cambiar tamaño', async () => {
    crearApiFalsa();
    signInWithEmailAndPassword.mockImplementationOnce(() => new Promise(() => {}));
    renderizarPanel('/iniciar-sesion');

    await iniciar();

    const boton = await screen.findByRole('button', { name: 'Entrando…' });
    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'true');
    expect(boton.className).toContain('h-12');
    expect(boton.querySelector('.indicador-espera')).not.toBeNull();
  });
});
