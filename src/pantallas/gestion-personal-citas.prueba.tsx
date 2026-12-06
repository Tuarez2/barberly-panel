// Citas futuras del barbero (ADM-09, ADM-08): lista, vacío y Reasignar.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const ID = corteFino.barberia.id;
const MEMBRESIA = '6f1c2a40-0000-4000-8000-000000000702';
const LUIS = '6f1c2a40-0000-4000-8000-000000000511';
const DIEGO = '6f1c2a40-0000-4000-8000-000000000512';
const SERVICIO = '6f1c2a40-0000-4000-8000-000000000601';
const CITA = '6f1c2a40-0000-4000-8000-000000000901';

const luis = {
  membresiaId: MEMBRESIA,
  rol: 'BARBERO',
  estado: 'ACTIVO',
  usuario: { nombre: 'Luis', correo: 'luis@correo.com' },
  barbero: {
    id: LUIS,
    nombreVisible: 'Luis',
    urlFoto: null,
    puedeEditarHorario: false,
    servicios: [],
  },
  citasFuturas: 1,
};

const listada = {
  id: CITA,
  estado: 'CONFIRMADA',
  iniciaEn: '2026-12-07T14:00:00.000Z', // 09:00 en Guayaquil
  terminaEn: '2026-12-07T14:30:00.000Z',
  pendienteDeCierre: false,
  cliente: { nombre: 'Carlos Mena', telefono: null },
  servicio: { id: SERVICIO, nombre: 'Degradado' },
  barbero: { id: LUIS, nombreVisible: 'Luis' },
  precioReserva: '2.00',
};

function abrir(citas: unknown[]) {
  const api = conSesionGuardada(perfilCon([corteFino]));
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({ datos: [luis], meta: { pagina: 1, limite: 50, total: 1 } }),
  );
  api.responder(`GET /barberias/${ID}/citas`, () =>
    json({ datos: citas, meta: { pagina: 1, limite: 20, total: citas.length } }),
  );
  api.responder(`GET /barberias/${ID}/barberos`, () =>
    json({
      datos: [
        { id: LUIS, nombreVisible: 'Luis', urlFoto: null, servicios: [SERVICIO] },
        { id: DIEGO, nombreVisible: 'Diego', urlFoto: null, servicios: [SERVICIO] },
      ],
      meta: { total: 2 },
    }),
  );
  api.responder(`GET /barberias/${ID}/disponibilidad`, () =>
    json({ datos: { fecha: '2026-12-07', horarios: [{ iniciaEn: listada.iniciaEn }] } }),
  );
  api.responder(`GET /citas/${CITA}`, () =>
    json({
      datos: {
        ...listada,
        cliente: { id: 'c', nombre: 'Carlos Mena', telefono: '+593991234567' },
        servicio: { id: SERVICIO, nombre: 'Degradado', duracionMinutos: 30, precio: '8.00' },
        notas: null,
        motivoCancelacion: null,
      },
    }),
  );
  api.responder(`PATCH /citas/${CITA}/reasignar`, () => json({ datos: listada }));
  return { api, ...renderizarPanel(`/equipo/${MEMBRESIA}/citas`) };
}

const ahoraOriginal = Settings.now;
beforeEach(() => {
  localStorage.clear();
  Settings.now = () => Date.parse('2026-12-05T13:00:00Z');
});
afterEach(() => {
  Settings.now = ahoraOriginal;
  vi.unstubAllGlobals();
});

describe('Citas futuras del barbero', () => {
  it('lista las citas pendientes y confirmadas desde hoy con el barbero', async () => {
    const { api } = abrir([listada]);
    const fila = (await screen.findByText('Carlos Mena')).closest('tr')!;
    expect(within(fila).getByText(/09:00/)).toBeInTheDocument();
    expect(within(fila).getByText('Degradado')).toBeInTheDocument();
    const url = new URL(
      api.fetch.mock.calls.map((c) => String(c[0])).find((u) => u.includes('/citas?'))!,
    );
    expect(url.searchParams.get('barberoId')).toBe(LUIS);
    expect(url.searchParams.get('estado')).toBe('PENDIENTE,CONFIRMADA');
    expect(url.searchParams.get('desde')).toBe('2026-12-05');
  });

  it('muestra el estado vacío', async () => {
    abrir([]);
    expect(await screen.findByText('Este barbero no tiene citas futuras')).toBeInTheDocument();
  });

  it('Reasignar abre el panel y envía el barbero elegido', async () => {
    const { api } = abrir([listada]);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Reasignar la cita de Carlos Mena' }),
    );
    const diego = await screen.findByRole('radio', { name: 'Diego' });
    await waitFor(() => expect(diego).toBeEnabled());
    fireEvent.click(diego);
    fireEvent.click(screen.getByRole('button', { name: 'Reasignar' }));
    await waitFor(() =>
      expect(api.solicitudes(`PATCH /citas/${CITA}/reasignar`)[0]?.cuerpo).toEqual({
        barberoId: DIEGO,
      }),
    );
  });
});
