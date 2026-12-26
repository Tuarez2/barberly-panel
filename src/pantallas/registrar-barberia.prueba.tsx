import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  sinRed,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_BARBERIA_ACTIVA } from '@/sesion/almacen-barberia-activa';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const nueva = membresia('PROPIETARIO', 'Zeta Barber', 2);
const comoBarbero = membresia('BARBERO', 'Alfa Cortes', 3);

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

function llenar(datos: {
  nombre: string;
  direccion: string;
  telefono: string;
  tambienAtiende?: boolean;
}) {
  escribir('Nombre de la barbería', datos.nombre);
  escribir('Dirección', datos.direccion);
  escribir('WhatsApp o teléfono de la barbería', datos.telefono);
  if (datos.tambienAtiende !== undefined) {
    fireEvent.click(screen.getByRole('radio', { name: datos.tambienAtiende ? 'Sí' : 'No' }));
  }
}

const registrar = () => fireEvent.click(screen.getByRole('button', { name: 'Registrar barbería' }));

function respuestaRegistro() {
  return json(
    {
      datos: {
        id: nueva.barberia.id,
        nombre: nueva.barberia.nombre,
        descripcion: null,
        direccion: 'Av. Amazonas 123',
        telefono: '+593991234567',
        publicada: false,
        activo: true,
        membresia: { id: nueva.id, rol: 'PROPIETARIO', estado: 'ACTIVO' },
      },
    },
    201,
  );
}

describe('Registrar barberia (HU-AUT-03, AUT-10, D-13, D-151)', () => {
  it('HU-AUT-03, D-151: desde /sin-acceso registra la barberia en marco dividido (paso 2 marcado) y entra a /configurar', async () => {
    const api = conSesionGuardada(perfilCon([comoBarbero]), perfilCon([comoBarbero, nueva]));
    api.responder('POST /barberias', respuestaRegistro);
    const { enrutador, container } = renderizarPanel('/');

    await screen.findByRole('heading', { name: '¿Cómo usas Barlis?' });
    fireEvent.click(screen.getByRole('link', { name: /Tengo una barbería/ }));
    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    expect(rutaActual(enrutador)).toBe('/registrar-barberia');
    expect(container.querySelector('.portada-acceso')).not.toBeNull();
    const pasoActivo = container.querySelector('.portada-acceso-texto li[aria-current="step"]');
    expect(pasoActivo?.textContent).toContain('Registra tu barbería');
    expect(screen.queryByLabelText(/Descripción/)).not.toBeInTheDocument();
    // El usuario ya tiene teléfono: no sale la casilla de número personal.
    expect(screen.queryByLabelText('También es mi número personal')).not.toBeInTheDocument();

    llenar({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '0991234567',
      tambienAtiende: false,
    });
    registrar();

    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Zeta Barber');
    expect(rutaActual(enrutador)).toBe('/configurar');
    const [solicitud] = api.solicitudes('POST /barberias');
    expect(solicitud?.cuerpo).toEqual({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '+593991234567',
      tambienAtiende: false,
    });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(api.solicitudes('GET /usuarios/yo')).toHaveLength(2);
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(nueva.id);
  });

  it('AUT-09: desde /elegir-barberia registra otra y queda como activa en /configurar', async () => {
    const otra = membresia('PROPIETARIO', 'Barba Negra', 4);
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, corteFino.id);
    const api = conSesionGuardada(
      perfilCon([otra, corteFino]),
      perfilCon([otra, corteFino, nueva]),
    );
    api.responder('POST /barberias', respuestaRegistro);
    const { enrutador } = renderizarPanel('/elegir-barberia');

    fireEvent.click(await screen.findByRole('link', { name: 'Registrar otra barbería' }));
    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    llenar({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '0991234567',
      tambienAtiende: true,
    });
    registrar();

    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Zeta Barber');
    expect(rutaActual(enrutador)).toBe('/configurar');
    expect(api.solicitudes('POST /barberias')[0]?.cuerpo).toEqual({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '+593991234567',
      tambienAtiende: true,
    });
  });

  it('D-151: sin teléfono personal usa la casilla marcada o pide "Tu celular" si la desmarca o escribe fijo, y soporta ubicación actual', async () => {
    const perfilSinTel = { ...perfilCon([]), telefono: null, perfilCompleto: false };
    const api = conSesionGuardada(perfilSinTel, perfilCon([nueva]));
    api.responder('POST /barberias', respuestaRegistro);

    const getCurrentPosition = vi.fn((exito: PositionCallback) => {
      exito({
        coords: {
          latitude: -2.18,
          longitude: -79.89,
          accuracy: 10,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });
    vi.stubGlobal('navigator', {
      ...navigator,
      geolocation: { getCurrentPosition },
    });

    try {
      const { enrutador } = renderizarPanel('/registrar-barberia');
      await screen.findByRole('heading', { name: 'Registra tu barbería' });

      // No pide geolocalización al montar.
      expect(getCurrentPosition).not.toHaveBeenCalled();
      const casillaPersonal = screen.getByLabelText('También es mi número personal');
      expect(casillaPersonal).toBeChecked();
      expect(screen.queryByLabelText('Tu celular')).not.toBeInTheDocument();

      // Al tocar "Usar mi ubicación actual" pide permiso y pone el pin.
      fireEvent.click(screen.getByRole('button', { name: 'Usar mi ubicación actual' }));
      expect(getCurrentPosition).toHaveBeenCalledTimes(1);
      expect(
        await screen.findByText(/Latitud -2\.180000, longitud -79\.890000/),
      ).toBeInTheDocument();

      // Si escribe teléfono fijo, pide "Tu celular".
      llenar({
        nombre: 'Zeta Barber',
        direccion: 'Av. Amazonas 123',
        telefono: '042345678',
        tambienAtiende: false,
      });
      expect(screen.queryByLabelText('También es mi número personal')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Tu celular')).toBeInTheDocument();
      escribir('Tu celular', '0987654321');
      registrar();

      await screen.findByTestId('barberia-activa');
      expect(rutaActual(enrutador)).toBe('/configurar');
      expect(api.solicitudes('POST /barberias')[0]?.cuerpo).toEqual({
        nombre: 'Zeta Barber',
        direccion: 'Av. Amazonas 123',
        telefono: '042345678',
        tambienAtiende: false,
        latitud: -2.18,
        longitud: -79.89,
        telefonoPropietario: '+593987654321',
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('D-151: un doble clic rápido no crea dos barberías', async () => {
    let soltar: () => void = () => undefined;
    const api = conSesionGuardada(perfilCon([comoBarbero]), perfilCon([comoBarbero, nueva]));
    api.responder('POST /barberias', async () => {
      await new Promise<void>((resolver) => {
        soltar = resolver;
      });
      return respuestaRegistro();
    });
    renderizarPanel('/registrar-barberia');
    await screen.findByRole('heading', { name: 'Registra tu barbería' });

    llenar({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '0991234567',
      tambienAtiende: false,
    });

    const boton = screen.getByRole('button', { name: 'Registrar barbería' });
    fireEvent.click(boton);
    fireEvent.click(boton);

    await waitFor(() => expect(api.solicitudes('POST /barberias')).toHaveLength(1));
    soltar();
    await screen.findByTestId('barberia-activa');
    expect(api.solicitudes('POST /barberias')).toHaveLength(1);
  });

  it('HU-AUT-03: valida con el contrato antes de enviar (nombre de 2, direccion vacia)', async () => {
    const api = conSesionGuardada(perfilCon([comoBarbero]));
    renderizarPanel('/registrar-barberia');

    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    llenar({ nombre: 'Ab', direccion: '', telefono: '12' });
    registrar();

    expect(
      await screen.findByText('El nombre debe tener al menos 3 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('La dirección debe tener al menos 3 caracteres')).toBeInTheDocument();
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
    expect(screen.getByText('Elige si también atiendes clientes.')).toBeInTheDocument();
    expect(api.solicitudes('POST /barberias')).toHaveLength(0);
  });

  it('D-150: la pregunta ¿Tú también atiendes clientes? nace sin marcar y es obligatoria', async () => {
    const api = conSesionGuardada(perfilCon([comoBarbero]));
    renderizarPanel('/registrar-barberia');

    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    expect(screen.getByText('¿Tú también atiendes clientes?')).toBeInTheDocument();
    expect(
      screen.getByText('Tendrás tu agenda en la app con esta misma cuenta'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Sí' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'No' })).not.toBeChecked();

    llenar({ nombre: 'Zeta Barber', direccion: 'Av. Amazonas 123', telefono: '0991234567' });
    registrar();

    expect(await screen.findByText('Elige si también atiendes clientes.')).toBeInTheDocument();
    expect(api.solicitudes('POST /barberias')).toHaveLength(0);
  });

  it('HU-AUT-03: DATOS_INVALIDOS de la API se muestra junto al campo y no cambia la barberia', async () => {
    const api = conSesionGuardada(perfilCon([comoBarbero]));
    api.responder('POST /barberias', () =>
      errorApi('DATOS_INVALIDOS', 422, [{ campo: 'direccion', mensaje: 'Dirección no válida' }]),
    );
    const { enrutador } = renderizarPanel('/registrar-barberia');

    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    llenar({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '0991234567',
      tambienAtiende: false,
    });
    registrar();

    expect(await screen.findByText('Dirección no válida')).toBeInTheDocument();
    expect(screen.getByText('Revisa los datos marcados.')).toBeInTheDocument();
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/registrar-barberia'));
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBeNull();
  });

  it('AUT-09: si falla GET /usuarios/yo tras registrar, guarda la nueva, no reenvia y deja reintentar', async () => {
    const api = conSesionGuardada();
    api.responder(
      'GET /usuarios/yo',
      () => json({ datos: perfilCon([comoBarbero]) }),
      sinRed,
      () => json({ datos: perfilCon([comoBarbero]) }),
      () => json({ datos: perfilCon([comoBarbero, nueva]) }),
    );
    api.responder('POST /barberias', respuestaRegistro);
    const { enrutador } = renderizarPanel('/registrar-barberia');

    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    llenar({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '0991234567',
      tambienAtiende: false,
    });
    registrar();

    const reintentar = await screen.findByRole('button', { name: 'Abrir mi barbería' });
    expect(
      screen.getByText('Tu barbería quedó registrada, pero no pudimos abrirla. Intenta de nuevo.'),
    ).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/registrar-barberia');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(nueva.id);
    expect(screen.queryByRole('button', { name: 'Registrar barbería' })).not.toBeInTheDocument();

    // El perfil recargado aun no trae la membresia nueva: sigue esperando.
    fireEvent.click(reintentar);
    await waitFor(() => expect(api.solicitudes('GET /usuarios/yo')).toHaveLength(3));
    expect(await screen.findByRole('button', { name: 'Abrir mi barbería' })).toBeEnabled();
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(nueva.id);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir mi barbería' }));

    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Zeta Barber');
    expect(rutaActual(enrutador)).toBe('/configurar');
    expect(api.solicitudes('POST /barberias')).toHaveLength(1);
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(nueva.id);
  });

  it('sin sesion, /registrar-barberia lleva a /iniciar-sesion', async () => {
    conSesionGuardada();
    localStorage.clear();
    const { enrutador } = renderizarPanel('/registrar-barberia');

    await screen.findByRole('heading', { name: 'Hola de nuevo' });
    expect(rutaActual(enrutador)).toBe('/iniciar-sesion');
  });
});
