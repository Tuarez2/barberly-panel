import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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
  escribir('Teléfono', datos.telefono);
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

describe('Registrar barberia (HU-AUT-03, AUT-10, D-13)', () => {
  it('HU-AUT-03: desde /sin-acceso registra la barberia y entra a / con la nueva como activa', async () => {
    const api = conSesionGuardada(perfilCon([comoBarbero]), perfilCon([comoBarbero, nueva]));
    api.responder('POST /barberias', respuestaRegistro);
    const { enrutador } = renderizarPanel('/');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    fireEvent.click(screen.getByRole('link', { name: 'Registrar barbería' }));
    await screen.findByRole('heading', { name: 'Registra tu barbería' });
    expect(rutaActual(enrutador)).toBe('/registrar-barberia');

    llenar({
      nombre: 'Zeta Barber',
      direccion: 'Av. Amazonas 123',
      telefono: '0991234567',
      tambienAtiende: false,
    });
    registrar();

    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Zeta Barber');
    expect(rutaActual(enrutador)).toBe('/resumen');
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

  it('AUT-09: desde /elegir-barberia registra otra y queda como activa', async () => {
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
    escribir('Descripción (opcional)', '  Cortes clásicos  ');
    registrar();

    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Zeta Barber');
    expect(rutaActual(enrutador)).toBe('/resumen');
    expect(api.solicitudes('POST /barberias')[0]?.cuerpo).toMatchObject({
      descripcion: 'Cortes clásicos',
      tambienAtiende: true,
    });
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
    expect(rutaActual(enrutador)).toBe('/resumen');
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
