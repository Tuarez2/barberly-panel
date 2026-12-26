// Feriados y cierres: lista, filtro, quitar y estados (ADM-07, AGE-08, AGE-09, RN-26, D-42).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { errorApi, json, sinRed } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

import {
  BLOQUEO_DIA,
  GET_BLOQUEOS,
  ID,
  LUIS,
  NAVIDAD,
  pagina,
  PAUSA_LUIS,
  preparar,
} from './cierres.apoyo-prueba';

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

const urls = (api: ReturnType<typeof preparar>, metodo = 'GET') =>
  api.fetch.mock.calls
    .filter(([, init]) => (init?.method ?? 'GET') === metodo)
    .map(([u]) => String(u));

describe('Feriados y cierres, lista (ADM-07)', () => {
  it('muestra los próximos cierres desde hoy con ícono, fecha u horas y motivo', async () => {
    const api = preparar();
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Próximos cierres' });
    // Vista por defecto «Barbería»: solo el cierre de toda la barbería (barberoId nulo).
    const filas = within(lista).getAllByRole('listitem');
    expect(filas).toHaveLength(1);
    expect(screen.getByLabelText('Mostrar')).toHaveValue('barberia');
    expect(filas[0]).toHaveTextContent('Todo el día');
    expect(filas[0]).toHaveTextContent('Navidad · Toda la barbería');
    expect(
      within(filas[0]!).getByRole('img', { name: 'Cierre de toda la barbería' }),
    ).toBeVisible();
    expect(within(lista).queryByText(/Luis/)).not.toBeInTheDocument();
    // La lista; la de pendientes (D-80) lleva estado=PENDIENTE.
    const consulta = urls(api).find(
      (url) => url.includes('/bloqueos') && !url.includes('estado='),
    )!;
    expect(consulta).toContain('desde=2026-12-05');
    expect(consulta).toContain('limite=50');
    expect(consulta).not.toContain('barberoId');
    expect(screen.getByRole('link', { name: 'Agregar cierre' })).toHaveAttribute(
      'href',
      '/horarios/cierres/nuevo',
    );
  });

  it('«Todos» muestra también los bloqueos de barberos con horas y su ícono', async () => {
    preparar();
    renderizarPanel('/horarios/cierres');
    await screen.findByRole('list', { name: 'Próximos cierres' });
    fireEvent.change(screen.getByLabelText('Mostrar'), { target: { value: 'todos' } });

    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Próximos cierres' })).getAllByRole('listitem'),
      ).toHaveLength(2),
    );
    const fila = screen.getByText(/Sin motivo · Luis/).closest('li')!;
    expect(fila).toHaveTextContent('13:00 a 14:00');
    expect(within(fila).getByRole('img', { name: 'Bloqueo de un barbero' })).toBeVisible();
  });

  it('en «Barbería» ofrece «Cargar más» si la página de 50 trae más', async () => {
    const api = preparar();
    api.responder(GET_BLOQUEOS, () =>
      json({ datos: [PAUSA_LUIS], meta: { pagina: 1, limite: 50, total: 80 } }),
    );
    renderizarPanel('/horarios/cierres');
    // La primera página solo trae un bloqueo de barbero: vista vacía, pero hay más por cargar.
    api.responder(GET_BLOQUEOS, () =>
      json({ datos: [PAUSA_LUIS], meta: { pagina: 1, limite: 50, total: 80 } }),
    );
    const mas = await screen.findByRole('button', { name: 'Cargar más' });
    api.responder(GET_BLOQUEOS, () =>
      json({ datos: [NAVIDAD], meta: { pagina: 2, limite: 50, total: 80 } }),
    );
    fireEvent.click(mas);

    expect(await screen.findByText('Navidad · Toda la barbería')).toBeInTheDocument();
    expect(urls(api).some((url) => url.includes('pagina=2'))).toBe(true);
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
  });

  it('filtra por barbero y pagina', async () => {
    const api = preparar();
    api.responder(GET_BLOQUEOS, () => pagina([NAVIDAD, PAUSA_LUIS], 25));
    renderizarPanel('/horarios/cierres');
    await screen.findByRole('option', { name: 'Luis' });
    api.responder(GET_BLOQUEOS, () => pagina([PAUSA_LUIS], 25));
    fireEvent.change(screen.getByLabelText('Mostrar'), { target: { value: LUIS } });
    await waitFor(() =>
      expect(urls(api).some((url) => url.includes(`barberoId=${LUIS}`))).toBe(true),
    );
    expect(await screen.findByText('Página 1 de 3')).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Próximos cierres' })).getAllByRole('listitem'),
    ).toHaveLength(1);
  });

  it('quita un cierre con confirmación y recarga la lista', async () => {
    const api = preparar();
    api.responder(
      GET_BLOQUEOS,
      () => pagina([NAVIDAD, PAUSA_LUIS]),
      () => pagina([PAUSA_LUIS]),
    );
    api.responder(
      `DELETE /barberias/${ID}/bloqueos/${BLOQUEO_DIA}`,
      () => new Response(null, { status: 204 }),
    );
    renderizarPanel('/horarios/cierres');
    await screen.findByRole('list', { name: 'Próximos cierres' });

    fireEvent.click(screen.getAllByRole('button', { name: /^Quitar el cierre del/ })[0]!);
    const dialogo = await screen.findByRole('alertdialog');
    expect(urls(api, 'DELETE')).toHaveLength(0);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Quitar cierre' }));

    await waitFor(() => expect(urls(api, 'DELETE')[0]).toContain(`/bloqueos/${BLOQUEO_DIA}`));
    expect(await screen.findByText('No tienes cierres próximos')).toBeInTheDocument();
    expect(screen.queryByText('Navidad · Toda la barbería')).not.toBeInTheDocument();
  });

  it('si quitar falla muestra el error en el diálogo y no cierra', async () => {
    const api = preparar();
    api.responder(`DELETE /barberias/${ID}/bloqueos/${BLOQUEO_DIA}`, () =>
      errorApi('NO_ENCONTRADO', 404),
    );
    renderizarPanel('/horarios/cierres');
    await screen.findByRole('list', { name: 'Próximos cierres' });

    fireEvent.click(screen.getAllByRole('button', { name: /^Quitar el cierre del/ })[0]!);
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Quitar cierre' }));

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Ese cierre ya no existe');
  });
});

describe('Feriados y cierres, estados', () => {
  it('muestra la carga mientras llegan los cierres', async () => {
    const api = preparar();
    api.responder(GET_BLOQUEOS, () => new Promise<Response>(() => {}));
    renderizarPanel('/horarios/cierres');

    expect(
      await screen.findByRole('status', { name: 'Cargando los cierres…' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.solicitudes(GET_BLOQUEOS).length).toBeGreaterThan(0));
    expect(screen.getByRole('status', { name: 'Cargando los cierres…' })).toBeInTheDocument();
  });

  it('sin cierres muestra el estado vacío con la acción de agregar', async () => {
    const api = preparar();
    api.responder(GET_BLOQUEOS, () => pagina([]));
    const { enrutador } = renderizarPanel('/horarios/cierres');

    expect(await screen.findByText('No tienes cierres próximos')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Agregar cierre' })).not.toBeInTheDocument();
    fireEvent.click(
      within(screen.getByRole('status')).getByRole('button', { name: 'Agregar cierre' }),
    );
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres/nuevo'));
  });

  it('un error de red muestra el mensaje y Reintentar lo recupera', async () => {
    const api = preparar();
    api.responder(
      GET_BLOQUEOS,
      () => sinRed(),
      () => pagina([NAVIDAD]),
    );
    renderizarPanel('/horarios/cierres');

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('No pudimos cargar los cierres.');
    fireEvent.click(within(alerta).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Navidad · Toda la barbería')).toBeInTheDocument();
  });
});

describe('Enlaces desde Horarios', () => {
  it('Toda la barbería enlaza a los cierres y un barbero al formulario con ?barbero=', async () => {
    const api = preparar();
    api.responder(`GET /barberias/${ID}/horarios`, () => json({ datos: [] }));
    renderizarPanel('/horarios');
    const enlace = await screen.findByRole('link', { name: 'Feriados y cierres' });
    expect(enlace).toHaveAttribute('href', '/horarios/cierres');

    fireEvent.click(screen.getByRole('combobox', { name: 'Horario de' }));
    fireEvent.click(await screen.findByRole('option', { name: 'Luis' }));
    expect(
      await screen.findByRole('link', { name: 'Agregar bloqueo o día libre' }),
    ).toHaveAttribute('href', `/horarios/cierres/nuevo?barbero=${LUIS}`);
  });
});
