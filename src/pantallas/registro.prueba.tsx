import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { canjeCorrecto, crearApiFalsa, errorApi, json, perfil } from '@/pruebas/api-falsa';
import {
  createUserWithEmailAndPassword,
  firebaseFalso,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  updateProfile,
} from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_RENOVACION_HEREDADA } from '@/sesion/almacen-sesion';

const validos = {
  Nombre: 'Ana Pérez',
  Correo: 'Ana@Correo.com',
  Contraseña: 'clave1234',
};

async function registrar(cambios: Partial<typeof validos> = {}, aceptarTerminos = true) {
  await screen.findByRole('heading', { name: 'Crea tu cuenta' });
  for (const [etiqueta, valor] of Object.entries({ ...validos, ...cambios })) {
    fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
  }
  if (aceptarTerminos) {
    fireEvent.click(screen.getByRole('checkbox'));
  }
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
}

describe('Registro con Firebase (HU-AUT-01, AUT-01, D-40)', () => {
  it('HU-AUT-01: con una contraseña de menos de 8 caracteres dice que requisito falta', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/registro');

    await registrar({ Contraseña: 'abc12' });

    expect(
      await screen.findByText('La contraseña debe tener al menos 8 caracteres'),
    ).toBeInTheDocument();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('valida nombre, correo y contraseña con el contrato antes de llamar a Firebase', async () => {
    crearApiFalsa();
    renderizarPanel('/registro');

    await registrar({ Nombre: 'A', Correo: 'no-es-correo', Contraseña: 'solamenteletras' });

    expect(await screen.findByText('Usa entre 2 y 50 caracteres')).toBeInTheDocument();
    expect(screen.getByText('Escribe un correo válido')).toBeInTheDocument();
    expect(screen.getByText('La contraseña debe tener al menos un número')).toBeInTheDocument();
    expect(screen.queryByLabelText('Teléfono')).not.toBeInTheDocument();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
  });

  it('D-75: rechaza números o palabras > 20 y normaliza espacios repetidos en el nombre', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () =>
      errorApi('CORREO_NO_VERIFICADO', 403),
    );
    renderizarPanel('/registro');

    await registrar({ Nombre: 'Ana 99' });
    expect(await screen.findByText('Solo letras, espacios, apóstrofo o guion')).toBeInTheDocument();
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'A'.repeat(21) } });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(
      await screen.findByText('Cada palabra puede tener hasta 20 caracteres'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Nombre'), {
      target: { value: "  María   O'Connor-Núñez  " },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(await screen.findByRole('heading', { name: 'Verifica tu correo' })).toBeInTheDocument();
    expect(updateProfile).toHaveBeenCalledWith(expect.anything(), {
      displayName: "María O'Connor-Núñez",
    });
  });

  it('HU-AUT-01: crea la cuenta en Firebase con el nombre y, sin verificar, pasa a "Verifica tu correo"', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () =>
      errorApi('CORREO_NO_VERIFICADO', 403),
    );
    api.responder(
      'POST /autenticacion/correo-verificacion',
      () => new Response(null, { status: 204 }),
    );
    const { enrutador } = renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('heading', { name: 'Verifica tu correo' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/verificar-correo');
    expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
      firebaseFalso.auth,
      'ana@correo.com',
      'clave1234',
    );
    expect(updateProfile).toHaveBeenCalledWith(expect.anything(), { displayName: 'Ana Pérez' });
    expect(api.solicitudes('POST /autenticacion/panel/firebase')[0]?.cuerpo).toEqual({
      idToken: 'id-token-firebase',
      dispositivo: 'Navegador en computadora',
      aceptarTerminos: true,
    });
    expect(api.solicitudes('POST /autenticacion/correo-verificacion')).toHaveLength(1);
    expect(sendEmailVerification).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
  });

  it('AUT-01: si updateProfile falla tras crear la cuenta, lo ignora y sigue con el canje', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () =>
      errorApi('CORREO_NO_VERIFICADO', 403),
    );
    api.responder(
      'POST /autenticacion/correo-verificacion',
      () => new Response(null, { status: 204 }),
    );
    firebaseFalso.fallar('updateProfile', 'auth/network-request-failed');
    const { enrutador } = renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('heading', { name: 'Verifica tu correo' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/verificar-correo');
    expect(updateProfile).toHaveBeenCalledTimes(1);
    expect(api.solicitudes('POST /autenticacion/panel/firebase')).toHaveLength(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('D-151: con Google nuevo desde /registro pide solo términos en Completa tu perfil (sin teléfono) y lleva a /registrar-barberia', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto(false));
    api.responder(
      'GET /usuarios/yo',
      () =>
        json({
          datos: {
            ...perfil([]),
            telefono: null,
            perfilCompleto: false,
            terminosVigentes: false,
          },
        }),
      () =>
        json({
          datos: {
            ...perfil([]),
            telefono: null,
            perfilCompleto: false,
            terminosVigentes: true,
          },
        }),
    );
    api.responder('POST /usuarios/yo/aceptar-terminos', () =>
      json({
        datos: {
          terminosAceptadosEn: '2026-12-25T20:00:00.000Z',
          versionTerminos: '2026-12',
          terminosVigentes: true,
        },
      }),
    );
    const { enrutador } = renderizarPanel('/registro');

    fireEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }));

    expect(await screen.findByRole('heading', { name: 'Completa tu perfil' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/completar-perfil');
    expect(screen.queryByLabelText('Teléfono')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Nombre')).not.toBeInTheDocument();
    expect(signInWithPopup).toHaveBeenCalledTimes(1);
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
    expect(signOut).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(
      await screen.findByRole('heading', { name: 'Registra tu barbería' }),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/registrar-barberia');
    expect(api.solicitudes('PATCH /usuarios/yo')).toHaveLength(0);
  });

  it('D-151: con Google desde /registro si ya es propietario entra normal a /resumen', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', canjeCorrecto(true));
    api.responder('GET /usuarios/yo', () => json({ datos: perfil(['PROPIETARIO']) }));
    const { enrutador } = renderizarPanel('/registro');

    fireEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }));

    expect(await screen.findByRole('heading', { name: 'Hola, Ana Pérez' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/resumen');
  });

  it.each([
    ['auth/email-already-in-use', 'Ya existe una cuenta con ese correo. Inicia sesión.'],
    [
      'auth/weak-password',
      'Esa contraseña es muy débil. Usa al menos 8 caracteres, con letras y números.',
    ],
    ['auth/invalid-email', 'Escribe un correo válido.'],
    ['auth/network-request-failed', 'No hay conexión. Revisa tu internet e intenta de nuevo.'],
  ])('Firebase %s: lo traduce y no canjea', async (codigo, mensaje) => {
    const api = crearApiFalsa();
    firebaseFalso.fallar('iniciar', codigo);
    const { enrutador } = renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('alert')).toHaveTextContent(mensaje);
    expect(rutaActual(enrutador)).toBe('/registro');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Ana Pérez');
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('DEMASIADAS_SOLICITUDES en el canje: pide esperar', async () => {
    const api = crearApiFalsa();
    api.responder('POST /autenticacion/panel/firebase', () =>
      errorApi('DEMASIADAS_SOLICITUDES', 429),
    );
    renderizarPanel('/registro');

    await registrar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Espera unos minutos e intenta de nuevo.',
    );
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
  });

  it('D-53: exige marcar la casilla de Términos y privacidad antes de llamar a Firebase', async () => {
    const api = crearApiFalsa();
    renderizarPanel('/registro');

    await registrar({}, false);

    expect(
      await screen.findByText(
        'Debes aceptar los Términos de uso y la Política de privacidad para continuar.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Términos de uso' })).toHaveAttribute(
      'href',
      '/terminos',
    );
    expect(screen.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    );
    expect(createUserWithEmailAndPassword).not.toHaveBeenCalled();
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('lleva a /iniciar-sesion', async () => {
    crearApiFalsa();
    const { enrutador } = renderizarPanel('/registro');

    fireEvent.click(await screen.findByRole('link', { name: 'Iniciar sesión' }));

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });

  it('D-147 (T10.329): usa marco dividido, orden de campos, nota de Google y pasos informativos', async () => {
    crearApiFalsa();
    const { container } = renderizarPanel('/registro');
    const titulo = await screen.findByRole('heading', { name: 'Crea tu cuenta' });
    expect(titulo.querySelector('span.italic')).toHaveTextContent('cuenta');
    expect(screen.getByText('Configura tu barbería en unos minutos.')).toBeInTheDocument();

    const nombre = screen.getByLabelText('Nombre');
    const correo = screen.getByLabelText('Correo');
    const clave = screen.getByLabelText('Contraseña');
    const requisitos = screen.getByTestId('requisitos-clave');
    const terminos = screen.getByRole('checkbox');
    const botonCrear = screen.getByRole('button', { name: 'Crear cuenta' });
    const botonGoogle = screen.getByRole('button', { name: 'Continuar con Google' });
    const notaGoogle = screen.getByText('Con Google aceptarás los términos en el siguiente paso.');
    const enlaceIniciar = screen.getByRole('link', { name: 'Iniciar sesión' });

    expect(nombre).toHaveAttribute('placeholder', 'Tu nombre');
    expect(correo).toHaveAttribute('placeholder', 'tucorreo@ejemplo.com');
    expect(clave).toHaveAttribute('placeholder', 'Crea una contraseña');
    expect(botonGoogle.className).toContain('border-borde-secundario');

    const ordenados = [
      nombre,
      correo,
      clave,
      requisitos,
      terminos,
      botonCrear,
      botonGoogle,
      notaGoogle,
      enlaceIniciar,
    ];
    for (let i = 0; i < ordenados.length - 1; i++) {
      const actual = ordenados[i]!;
      const siguiente = ordenados[i + 1]!;
      expect(actual.compareDocumentPosition(siguiente) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }

    // Portada y bloque bajo el formulario (el CSS alterna con display: none en 1024 px).
    const portada = container.querySelector('.portada-acceso');
    expect(portada).not.toBeNull();
    expect(portada).not.toHaveAttribute('aria-hidden');
    const bloquePortada = container.querySelector('.portada-acceso-texto');
    const bloqueMovil = container.querySelector('.acceso-bajo-formulario');
    expect(bloquePortada).not.toBeNull();
    expect(bloqueMovil).not.toBeNull();
    for (const bloque of [bloquePortada, bloqueMovil]) {
      expect(bloque?.textContent).toContain('En unos minutos tu barbería queda lista');
      expect(bloque?.querySelectorAll('ol li')).toHaveLength(4);
      expect(bloque?.textContent).toContain('30 días de Pro gratis, sin tarjeta');
    }
  });

  it('D-147 (T10.329): muestra requisitos visibles desde el inicio y los marca con icono y texto al escribir', async () => {
    crearApiFalsa();
    renderizarPanel('/registro');
    await screen.findByRole('heading', { name: 'Crea tu cuenta' });

    const minimo = screen.getByTestId('requisito-clave-minimo');
    const letra = screen.getByTestId('requisito-clave-letra');
    const numero = screen.getByTestId('requisito-clave-numero');

    expect(minimo).toHaveAttribute('data-cumplido', 'false');
    expect(minimo).toHaveTextContent('Pendiente: 8 caracteres o más');
    expect(letra).toHaveAttribute('data-cumplido', 'false');
    expect(letra).toHaveTextContent('Pendiente: Una letra');
    expect(numero).toHaveAttribute('data-cumplido', 'false');
    expect(numero).toHaveTextContent('Pendiente: Un número');

    const clave = screen.getByLabelText('Contraseña');
    fireEvent.change(clave, { target: { value: 'abc' } });
    expect(letra).toHaveAttribute('data-cumplido', 'true');
    expect(letra).toHaveTextContent('Cumplido: Una letra');
    expect(letra.querySelector('svg')).not.toBeNull();
    expect(minimo).toHaveAttribute('data-cumplido', 'false');
    expect(numero).toHaveAttribute('data-cumplido', 'false');

    fireEvent.change(clave, { target: { value: 'abc12345' } });
    expect(minimo).toHaveAttribute('data-cumplido', 'true');
    expect(minimo).toHaveTextContent('Cumplido: 8 caracteres o más');
    expect(letra).toHaveAttribute('data-cumplido', 'true');
    expect(numero).toHaveAttribute('data-cumplido', 'true');
    expect(numero).toHaveTextContent('Cumplido: Un número');
  });
});
