// Bloqueos con aprobación en el panel (O1, D-80): Por aprobar en Feriados y cierres (aprobar y
// rechazar), editar un cierre, contador en el menú y tarjeta en el Resumen.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { conSesionGuardada, errorApi, json, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

import {
  BLOQUEO_DIA,
  corteFino,
  GET_PENDIENTES,
  ID,
  LUIS,
  NAVIDAD,
  pagina,
  PAUSA_LUIS,
  preparar,
} from './cierres.apoyo-prueba';

const PENDIENTE_ID = '6f1c2a40-0000-4000-8000-000000000a07';
// Martes 15 de diciembre de 15:00 a 16:00 en Guayaquil (UTC-5).
const PENDIENTE = {
  id: PENDIENTE_ID,
  barberoId: LUIS,
  iniciaEn: '2026-12-15T20:00:00.000Z',
  terminaEn: '2026-12-15T21:00:00.000Z',
  motivo: 'Médico',
  estado: 'PENDIENTE' as const,
};
const APROBAR = `POST /barberias/${ID}/bloqueos/${PENDIENTE_ID}/aprobar`;
const RECHAZAR = `POST /barberias/${ID}/bloqueos/${PENDIENTE_ID}/rechazar`;

const zonaOriginal = Settings.defaultZone;
const ahoraOriginal = Settings.now;
beforeEach(() => {
  // 10:00 del 5 de diciembre en Guayaquil.
  Settings.now = () => Date.parse('2026-12-05T15:00:00Z');
});
afterEach(() => {
  Settings.defaultZone = zonaOriginal;
  Settings.now = ahoraOriginal;
});

function conPendientes(...datos: unknown[]) {
  const api = preparar();
  api.responder(GET_PENDIENTES, ...datos.map((lista) => () => pagina(lista as unknown[])));
  return api;
}

describe('D-80: Por aprobar en Feriados y cierres', () => {
  it('lista el pendiente con barbero y motivo, y Aprobar lo quita y avisa', async () => {
    const api = conPendientes([PENDIENTE], []);
    api.responder(APROBAR, () => json({ datos: { ...PENDIENTE, estado: 'APROBADO' } }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Bloqueos por aprobar' });
    expect(screen.getByRole('heading', { name: 'Por aprobar (1)' })).toBeInTheDocument();
    const fila = within(lista).getByRole('listitem');
    expect(fila).toHaveTextContent('15:00 a 16:00');
    expect(fila).toHaveTextContent('Luis · Médico');

    fireEvent.click(within(fila).getByRole('button', { name: /^Aprobar el bloqueo del/ }));

    expect(await screen.findByText('Aprobamos el bloqueo.')).toBeInTheDocument();
    expect(api.solicitudes(APROBAR)).toHaveLength(1);
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Bloqueos por aprobar' })).not.toBeInTheDocument(),
    );
  });

  it('Rechazar pide confirmación, llama a /rechazar y avisa que se le dijo al barbero', async () => {
    const api = conPendientes([PENDIENTE], []);
    api.responder(RECHAZAR, () => new Response(null, { status: 204 }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Bloqueos por aprobar' });
    fireEvent.click(within(lista).getByRole('button', { name: /^Rechazar el bloqueo del/ }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent(
      'El horario vuelve a estar disponible y le avisamos al barbero.',
    );
    expect(api.solicitudes(RECHAZAR)).toHaveLength(0);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Rechazar bloqueo' }));

    expect(
      await screen.findByText('Rechazamos el bloqueo y le avisamos al barbero.'),
    ).toBeInTheDocument();
    expect(api.solicitudes(RECHAZAR)).toHaveLength(1);
  });

  it('si otro ya decidió, TRANSICION_INVALIDA muestra el mensaje', async () => {
    const api = conPendientes([PENDIENTE]);
    api.responder(APROBAR, () => errorApi('TRANSICION_INVALIDA', 409));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Bloqueos por aprobar' });
    fireEvent.click(within(lista).getByRole('button', { name: /^Aprobar el bloqueo del/ }));

    expect(
      await screen.findByText('Ese bloqueo ya no espera aprobación. Actualizamos la lista.'),
    ).toBeInTheDocument();
  });

  it('sin pendientes no muestra la sección; un pendiente en la lista lleva la marca', async () => {
    const api = conPendientes([]);
    api.responder(`GET /barberias/${ID}/bloqueos`, () =>
      pagina([NAVIDAD, { ...PAUSA_LUIS, estado: 'PENDIENTE' }]),
    );
    renderizarPanel('/horarios/cierres');
    await screen.findByRole('list', { name: 'Próximos cierres' });
    fireEvent.change(screen.getByLabelText('Mostrar'), { target: { value: 'todos' } });

    const fila = (await screen.findByText(/Sin motivo · Luis/)).closest('li')!;
    expect(within(fila).getByText('Pendiente de aprobación')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^Por aprobar/ })).not.toBeInTheDocument();
  });
});

describe('D-80: editar un cierre', () => {
  it('Editar abre el formulario con los datos y guarda con PATCH; vuelve a la lista', async () => {
    const api = conPendientes([]);
    const PATCH = `PATCH /barberias/${ID}/bloqueos/${BLOQUEO_DIA}`;
    api.responder(PATCH, () => json({ datos: { ...NAVIDAD, motivo: 'Feriado' } }));
    const { enrutador } = renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Próximos cierres' });
    fireEvent.click(within(lista).getByRole('link', { name: /^Editar el cierre del/ }));

    expect(await screen.findByRole('heading', { name: 'Editar cierre' })).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe(`/horarios/cierres/${BLOQUEO_DIA}/editar`);
    const motivo = screen.getByLabelText('Motivo (opcional)');
    expect(motivo).toHaveValue('Navidad');
    expect(screen.getByRole('switch', { name: 'Todo el día' })).toBeChecked();
    fireEvent.change(motivo, { target: { value: ' Feriado ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cierre' }));

    expect(await screen.findByText('Guardamos los cambios del cierre.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes(PATCH);
    const cuerpo = solicitud?.cuerpo as { iniciaEn: string; terminaEn: string; motivo: string };
    expect(Object.keys(cuerpo).sort()).toEqual(['iniciaEn', 'motivo', 'terminaEn']);
    expect(cuerpo.motivo).toBe('Feriado');
    expect(Date.parse(cuerpo.iniciaEn)).toBe(Date.parse(NAVIDAD.iniciaEn));
    expect(Date.parse(cuerpo.terminaEn)).toBe(Date.parse(NAVIDAD.terminaEn));
    expect(rutaActual(enrutador)).toBe('/horarios/cierres');
  });

  it('abrir la edición sin venir de la lista ofrece volver a los cierres', async () => {
    conPendientes([]);
    const { enrutador } = renderizarPanel(`/horarios/cierres/${BLOQUEO_DIA}/editar`);

    expect(
      await screen.findByText('Abre el cierre que quieres editar desde la lista.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver los cierres' }));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
  });
});

describe('D-80: aviso al propietario en el panel', () => {
  it('el menú muestra el contador junto a Horarios y cierres', async () => {
    conPendientes([PENDIENTE, { ...PENDIENTE, id: '6f1c2a40-0000-4000-8000-000000000a08' }]);
    renderizarPanel('/horarios/cierres');

    expect(
      await screen.findByRole('link', { name: 'Horarios y cierres, 2 bloqueos por aprobar' }),
    ).toBeInTheDocument();
  });

  it('el Resumen muestra la tarjeta con Revisar hacia Feriados y cierres', async () => {
    const api = conSesionGuardada(perfilCon([corteFino]));
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({
        datos: {
          publicada: true,
          activo: true,
          progreso: { completos: 4, total: 4 },
          pasos: [],
        },
      }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () =>
      json({
        datos: {
          fecha: '2026-12-05',
          citas: { total: 0, completadas: 0, porAtender: 0, canceladas: 0, ausentes: 0 },
          ingresos: '0.00',
          ocupacion: 0,
          proximas: [],
          avisos: [],
        },
      }),
    );
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
    );
    api.responder(GET_PENDIENTES, () =>
      json({ datos: [PENDIENTE], meta: { pagina: 1, limite: 50, total: 1 } }),
    );
    renderizarPanel('/resumen');

    const tarjeta = await screen.findByTestId('tarjeta-por-aprobar');
    expect(tarjeta).toHaveTextContent('1 bloqueo por aprobar');
    expect(within(tarjeta).getByRole('link', { name: 'Revisar' })).toHaveAttribute(
      'href',
      '/horarios/cierres',
    );
  });
});
