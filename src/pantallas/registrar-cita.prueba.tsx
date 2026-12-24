// Registrar cita (RES-16, D-66, D-67, RN-PNL-C): pasos, cliente por teléfono, idempotencia, errores
// de la API y horas en la zona de la barbería.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  sinRed,
} from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const ID = corteFino.barberia.id;
const SERVICIO = '6f1c2a40-0000-4000-8000-000000000601';
const OTRO_SERVICIO = '6f1c2a40-0000-4000-8000-000000000602';
const LUIS = '6f1c2a40-0000-4000-8000-000000000511';
const DIEGO = '6f1c2a40-0000-4000-8000-000000000512';
const CLIENTE = '6f1c2a40-0000-4000-8000-000000000801';
const CITA = '6f1c2a40-0000-4000-8000-000000000901';
const FECHA = '2026-12-05';

// 09:00 y 09:15 en Guayaquil (UTC-5).
const HORARIOS = [
  { iniciaEn: '2026-12-05T14:00:00.000Z' },
  { iniciaEn: '2026-12-05T14:15:00.000Z' },
];
const citaCreada = {
  id: CITA,
  estado: 'CONFIRMADA',
  iniciaEn: '2026-12-05T14:00:00.000Z',
  terminaEn: '2026-12-05T14:30:00.000Z',
};

function abrir(ruta = '/agenda/citas/nueva', horarios: unknown[] = HORARIOS) {
  const api = conSesionGuardada(perfilCon([corteFino]));
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
  );
  api.responder(`GET /barberias/${ID}/servicios`, () =>
    json({
      datos: [
        {
          id: SERVICIO,
          nombre: 'Degradado',
          descripcion: null,
          etiquetasEstilo: [],
          precio: '8.00',
          duracionMinutos: 30,
          activo: true,
        },
        {
          id: OTRO_SERVICIO,
          nombre: 'Barba',
          descripcion: null,
          etiquetasEstilo: [],
          precio: '5.00',
          duracionMinutos: 15,
          activo: true,
        },
      ],
      meta: { total: 2 },
    }),
  );
  api.responder(`GET /barberias/${ID}/barberos`, () =>
    json({
      datos: [
        { id: LUIS, nombreVisible: 'Luis', urlFoto: null, servicios: [SERVICIO, OTRO_SERVICIO] },
        { id: DIEGO, nombreVisible: 'Diego', urlFoto: null, servicios: [OTRO_SERVICIO] },
      ],
      meta: { total: 2 },
    }),
  );
  api.responder(`GET /barberias/${ID}/disponibilidad`, () =>
    json({ datos: { fecha: FECHA, horarios } }),
  );
  api.responder(`GET /barberias/${ID}/clientes`, () => json({ datos: [] }));
  api.responder(`GET /barberias/${ID}/agenda`, () =>
    json({ datos: { desde: FECHA, hasta: FECHA, dias: [] } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({ datos: [], meta: { pagina: 1, limite: 50, total: 0 } }),
  );
  api.responder(`POST /barberias/${ID}/citas`, () => json({ datos: citaCreada }, 201));
  return { api, ...renderizarPanel(ruta) };
}

const clic = (objetivo: string | RegExp | HTMLElement) =>
  fireEvent.click(
    objetivo instanceof HTMLElement ? objetivo : screen.getByRole('button', { name: objetivo }),
  );
const escribir = (etiqueta: string | RegExp, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });

async function elegirServicioYBarbero() {
  clic(await screen.findByRole('button', { name: 'Degradado' }));
  clic(await screen.findByRole('button', { name: 'Luis' }));
}

async function completarSinCuenta(nombre = 'Carlos Mena') {
  await elegirServicioYBarbero();
  clic(await screen.findByRole('button', { name: '09:00' }));
  escribir('Teléfono del cliente', '991234567');
  fireEvent.change(await screen.findByLabelText('Nombre del cliente'), {
    target: { value: nombre },
  });
}

const cuerpos = (api: ReturnType<typeof abrir>['api']) =>
  api.solicitudes(`POST /barberias/${ID}/citas`).map((s) => s.cuerpo as Record<string, unknown>);

const ahoraOriginal = Settings.now;
const zonaOriginal = Settings.defaultZone;

beforeEach(() => {
  localStorage.clear();
  Settings.now = () => Date.parse('2026-12-05T13:00:00Z'); // 08:00 del 5 en Guayaquil
});
afterEach(() => {
  Settings.now = ahoraOriginal;
  Settings.defaultZone = zonaOriginal;
  vi.unstubAllGlobals();
});

describe('Registrar cita', () => {
  it('registra a un cliente sin cuenta y vuelve a la agenda de la fecha', async () => {
    const { api, enrutador } = abrir();
    await completarSinCuenta();
    clic('Registrar cita');

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    const cuerpo = cuerpos(api)[0]!;
    expect(cuerpo).toMatchObject({
      servicioId: SERVICIO,
      barberoId: LUIS,
      iniciaEn: '2026-12-05T14:00:00Z',
      nombreCliente: 'Carlos Mena',
      telefonoCliente: '+593991234567',
    });
    expect(cuerpo.claveIdempotencia).toMatch(/^[0-9a-f-]{36}$/);
    expect(cuerpo).not.toHaveProperty('clienteId');
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/agenda'));
    expect(enrutador.state.location.search).toContain(`fecha=${FECHA}`);
    expect(await screen.findByText('Cita registrada')).toBeInTheDocument();
  });

  it('con coincidencia ofrece «Usar <nombre>» y envía clienteId', async () => {
    const { api } = abrir();
    api.responder(`GET /barberias/${ID}/clientes`, () =>
      json({ datos: [{ id: CLIENTE, nombre: 'Ana Paz' }] }),
    );
    await elegirServicioYBarbero();
    clic(await screen.findByRole('button', { name: '09:00' }));
    escribir('Teléfono del cliente', '0991234567');
    clic(await screen.findByRole('button', { name: 'Usar Ana Paz' }));
    expect(screen.queryByLabelText('Nombre del cliente')).toBeNull();
    clic('Registrar cita');

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    const cuerpo = cuerpos(api)[0]!;
    expect(cuerpo.clienteId).toBe(CLIENTE);
    expect(cuerpo).not.toHaveProperty('nombreCliente');
    expect(cuerpo).not.toHaveProperty('telefonoCliente');
  });

  it('con coincidencia se puede seguir sin vincular y se envían nombre y teléfono', async () => {
    const { api } = abrir();
    api.responder(`GET /barberias/${ID}/clientes`, () =>
      json({ datos: [{ id: CLIENTE, nombre: 'Ana Paz' }] }),
    );
    await elegirServicioYBarbero();
    clic(await screen.findByRole('button', { name: '09:00' }));
    escribir('Teléfono del cliente', '991234567');
    await screen.findByRole('button', { name: 'Usar Ana Paz' });
    clic('Seguir sin vincular');
    fireEvent.change(await screen.findByLabelText('Nombre del cliente'), {
      target: { value: '  Ana   Paz-Mora  ' },
    });
    clic('Registrar cita');

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    const cuerpo = cuerpos(api)[0]!;
    expect(cuerpo).toMatchObject({
      nombreCliente: 'Ana Paz-Mora',
      telefonoCliente: '+593991234567',
    });
    expect(cuerpo).not.toHaveProperty('clienteId');
  });

  it('D-75: rechaza nombre del cliente con caracteres no permitidos o palabra > 20', async () => {
    const { api } = abrir();
    api.responder(`GET /barberias/${ID}/clientes`, () => json({ datos: [] }));
    await elegirServicioYBarbero();
    clic(await screen.findByRole('button', { name: '09:00' }));
    escribir('Teléfono del cliente', '991234567');
    fireEvent.change(await screen.findByLabelText('Nombre del cliente'), {
      target: { value: 'Ana 99' },
    });
    clic('Registrar cita');

    expect(await screen.findByText('Solo letras, espacios, apóstrofo o guion')).toBeInTheDocument();
    expect(cuerpos(api)).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Nombre del cliente'), {
      target: { value: 'a'.repeat(21) },
    });
    clic('Registrar cita');

    expect(
      await screen.findByText('Cada palabra puede tener hasta 20 caracteres'),
    ).toBeInTheDocument();
    expect(cuerpos(api)).toHaveLength(0);
  });

  it('un reintento tras error de red usa la misma clave; al cambiar datos, una nueva', async () => {
    const { api } = abrir();
    api.responder(
      `POST /barberias/${ID}/citas`,
      () => sinRed(),
      () => sinRed(),
      () => json({ datos: citaCreada }, 201),
    );
    await completarSinCuenta();
    clic('Registrar cita');
    expect(await screen.findByText(/No hay conexión/)).toBeInTheDocument();
    clic('Registrar cita');
    await waitFor(() => expect(cuerpos(api)).toHaveLength(2));
    expect(cuerpos(api)[1]!.claveIdempotencia).toBe(cuerpos(api)[0]!.claveIdempotencia);

    fireEvent.change(screen.getByLabelText('Nombre del cliente'), {
      target: { value: "Carlos O'Connor Mena" },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Registrar cita' })).toBeEnabled(),
    );
    clic('Registrar cita');
    await waitFor(() => expect(cuerpos(api)).toHaveLength(3));
    expect(cuerpos(api)[2]!.nombreCliente).toBe("Carlos O'Connor Mena");
    expect(cuerpos(api)[2]!.claveIdempotencia).not.toBe(cuerpos(api)[0]!.claveIdempotencia);
  });

  it('un doble clic envía una sola solicitud y deshabilita el botón', async () => {
    const { api } = abrir();
    let liberar: () => void = () => undefined;
    api.responder(
      `POST /barberias/${ID}/citas`,
      () =>
        new Promise<Response>((resolver) => {
          liberar = () => resolver(json({ datos: citaCreada }, 201));
        }),
    );
    await completarSinCuenta();
    const boton = screen.getByRole('button', { name: 'Registrar cita' });
    fireEvent.click(boton);
    fireEvent.click(boton);
    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Registrando…' })).toBeDisabled(),
    );
    expect(cuerpos(api)).toHaveLength(1);
    liberar();
  });

  it.each([
    ['HORARIO_OCUPADO', 409, /acaba de ocuparse/],
    ['BARBERO_NO_DISPONIBLE', 409, /no está disponible a esa hora/],
  ])('%s recarga los horarios y pide elegir otro', async (codigo, estado, texto) => {
    const { api } = abrir();
    api.responder(`POST /barberias/${ID}/citas`, () => errorApi(codigo, estado));
    await completarSinCuenta();
    const antes = api.solicitudes(`GET /barberias/${ID}/disponibilidad`).length;
    clic('Registrar cita');

    expect(await screen.findByText(texto)).toBeInTheDocument();
    await waitFor(() =>
      expect(api.solicitudes(`GET /barberias/${ID}/disponibilidad`).length).toBeGreaterThan(antes),
    );
    expect(screen.getByRole('button', { name: '09:00' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('precarga barbero, fecha y hora desde la URL', async () => {
    abrir(`/agenda/citas/nueva?barberoId=${LUIS}&fecha=${FECHA}&hora=09:15`);
    clic(await screen.findByRole('button', { name: 'Degradado' }));
    expect(await screen.findByRole('button', { name: 'Luis' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByLabelText('Fecha')).toHaveValue(FECHA);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '09:15' })).toHaveAttribute('aria-pressed', 'true'),
    );
  });

  it('si la hora precargada no está disponible, lo avisa y no la selecciona', async () => {
    abrir(`/agenda/citas/nueva?barberoId=${LUIS}&fecha=${FECHA}&hora=11:00`);
    clic(await screen.findByRole('button', { name: 'Degradado' }));
    expect(await screen.findByText(/La hora 11:00 ya no está disponible/)).toBeInTheDocument();
    for (const hora of ['09:00', '09:15']) {
      expect(screen.getByRole('button', { name: hora })).toHaveAttribute('aria-pressed', 'false');
    }
  });

  it('valida en local y deja los errores junto a cada campo sin enviar', async () => {
    const { api } = abrir();
    await screen.findByRole('button', { name: 'Degradado' });
    clic('Registrar cita');

    expect(await screen.findByText('Elige un servicio')).toBeInTheDocument();
    expect(screen.getByText('Elige un barbero')).toBeInTheDocument();
    expect(screen.getByText('Elige un horario')).toBeInTheDocument();
    expect(screen.getByText(/Escribe el celular del cliente/)).toBeInTheDocument();
    expect(screen.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
    expect(cuerpos(api)).toHaveLength(0);
  });

  it('con el navegador en Asia/Tokyo el chip y el iniciaEn siguen la zona de la barbería', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const { api } = abrir();
    await completarSinCuenta();
    expect(screen.getByRole('button', { name: '09:00' })).toHaveAttribute('aria-pressed', 'true');
    clic('Registrar cita');
    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    expect(cuerpos(api)[0]!.iniciaEn).toBe('2026-12-05T14:00:00Z');
  });
});

describe('D-139: celular del cliente en Registrar cita', () => {
  it.each(['0991234567', '991234567', '+593991234567', '+5930991234567', '00593 99 123 4567'])(
    '%s pegado queda 0991234567',
    async (variante) => {
      abrir();
      await elegirServicioYBarbero();
      escribir('Teléfono del cliente', variante);
      expect(screen.getByLabelText('Teléfono del cliente')).toHaveValue('0991234567');
      escribir('Teléfono del cliente', '099123456');
      expect(screen.getByLabelText('Teléfono del cliente')).toHaveValue('099123456');
    },
  );
});
