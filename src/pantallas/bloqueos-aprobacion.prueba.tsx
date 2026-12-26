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
  it('el menú, la pestaña Horarios y el botón Cierres muestran el contador de bloqueos por aprobar (D-155)', async () => {
    const api = conPendientes([
      PENDIENTE,
      { ...PENDIENTE, id: '6f1c2a40-0000-4000-8000-000000000a08' },
    ]);
    api.responder(`GET /barberias/${ID}/horarios`, () => json({ datos: [] }));
    renderizarPanel('/horarios');

    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(
      await within(menu).findByRole('link', { name: 'Mi barbería, 2 bloqueos por aprobar' }),
    ).toBeInTheDocument();
    const pestanas = screen.getByRole('navigation', { name: 'Pestañas de Mi barbería' });
    expect(
      within(pestanas).getByRole('link', { name: 'Horarios, 2 bloqueos por aprobar' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: 'Feriados y cierres, 2 bloqueos por aprobar' }),
    ).toBeInTheDocument();
  });

  it('el Resumen muestra el bloqueo en Te necesita con Aprobar (no rojo) y Rechazar', async () => {
    const api = conSesionGuardada(perfilCon([corteFino]));
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({
        datos: {
          publicada: true,
          visibleParaClientes: true,
          fechaRegresoEn: null,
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
          citas: {
            total: 0,
            completadas: 0,
            porAtender: 0,
            porCerrar: 0,
            canceladas: 0,
            ausentes: 0,
          },
          ingresos: '0.00',
          ingresosEsperados: '0.00',
          dinero: {
            anticiposCobrados: '0.00',
            cobradoEnLocal: '0.00',
            porCobrar: '0.00',
            esperado: '0.00',
          },
          ocupacion: 0,
          ocupacionMinutos: { reservados: 0, laborables: 0 },
          serieSemanal: [
            { fecha: '2026-11-29', citas: 0, ingresos: '0.00', ocupacion: 0 },
            { fecha: '2026-11-30', citas: 0, ingresos: '0.00', ocupacion: 0 },
            { fecha: '2026-12-01', citas: 0, ingresos: '0.00', ocupacion: 0 },
            { fecha: '2026-12-02', citas: 0, ingresos: '0.00', ocupacion: 0 },
            { fecha: '2026-12-03', citas: 0, ingresos: '0.00', ocupacion: 0 },
            { fecha: '2026-12-04', citas: 0, ingresos: '0.00', ocupacion: 0 },
            { fecha: '2026-12-05', citas: 0, ingresos: '0.00', ocupacion: 0 },
          ],
          comparacionSemanaAnterior: {
            citasActual: 0,
            citasAnterior: 0,
            ingresosActual: '0.00',
            ingresosAnterior: '0.00',
          },
          proximas: [],
          avisos: [],
        },
      }),
    );
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({
        datos: [
          {
            membresiaId: '6f1c2a40-0000-4000-8000-000000000901',
            rol: 'BARBERO',
            estado: 'ACTIVO',
            barbero: { id: LUIS, nombreVisible: 'Luis', urlFoto: null },
          },
        ],
        meta: { pagina: 1, limite: 50, total: 1 },
      }),
    );
    api.responder(GET_PENDIENTES, () =>
      json({ datos: [PENDIENTE], meta: { pagina: 1, limite: 50, total: 1 } }),
    );
    renderizarPanel('/resumen');

    const bloque = await screen.findByTestId('bloque-te-necesita');
    expect(bloque).toHaveTextContent('Luis · Médico');
    const botonAprobar = within(bloque).getByRole('button', { name: /^Aprobar el bloqueo del/ });
    expect(botonAprobar).toHaveAttribute('data-variant', 'outline');
    expect(
      within(bloque).getByRole('button', { name: /^Rechazar el bloqueo del/ }),
    ).toBeInTheDocument();
  });
});

describe('T10.141: edición multi-día, medianoche, BLOQUEO_REPETIDO y aprobación', () => {
  const VARIOS_DIAS_ID = '6f1c2a40-0000-4000-8000-000000000a11';
  // Mié 23 dic 14:15 a Lun 28 dic 00:00 en Guayaquil (UTC-5).
  const VARIOS_DIAS = {
    id: VARIOS_DIAS_ID,
    barberoId: null,
    iniciaEn: '2026-12-23T19:15:00.000Z',
    terminaEn: '2026-12-28T05:00:00.000Z',
    motivo: 'Vacaciones',
    estado: 'APROBADO' as const,
  };
  const MEDIANOCHE_ID = '6f1c2a40-0000-4000-8000-000000000a12';
  // Vie 4 dic 12:00 a Sáb 5 dic 00:00 en Guayaquil (UTC-5).
  const HASTA_MEDIANOCHE = {
    id: MEDIANOCHE_ID,
    barberoId: null,
    iniciaEn: '2026-12-04T17:00:00.000Z',
    terminaEn: '2026-12-05T05:00:00.000Z',
    motivo: 'Mantenimiento',
    estado: 'APROBADO' as const,
  };

  it('editar un bloqueo de varios días desde una hora conserva inicio y fecha final al cambiar solo el motivo', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const api = conPendientes([]);
    api.responder(`GET /barberias/${ID}/bloqueos`, () => pagina([VARIOS_DIAS]));
    const PATCH = `PATCH /barberias/${ID}/bloqueos/${VARIOS_DIAS_ID}`;
    api.responder(PATCH, () => json({ datos: { ...VARIOS_DIAS, motivo: 'Descanso' } }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Próximos cierres' });
    expect(lista).toHaveTextContent('Mié 23 dic 14:15 – Dom 27 dic');
    fireEvent.click(
      within(lista).getByRole('link', {
        name: 'Editar el cierre del Mié 23 dic 14:15 – Dom 27 dic',
      }),
    );

    expect(await screen.findByRole('heading', { name: 'Editar cierre' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Todo el día' })).toBeChecked();
    expect(
      screen.getByText(
        'Se conserva la hora de inicio original (14:15) mientras no cambies la fecha de inicio.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Desde')).toHaveTextContent('23 de diciembre de 2026');
    expect(screen.getByLabelText('Hasta')).toHaveTextContent('27 de diciembre de 2026');

    fireEvent.change(screen.getByLabelText('Motivo (opcional)'), {
      target: { value: 'Descanso' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cierre' }));

    expect(await screen.findByText('Guardamos los cambios del cierre.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes(PATCH);
    const cuerpo = solicitud?.cuerpo as { iniciaEn: string; terminaEn: string; motivo: string };
    expect(Date.parse(cuerpo.iniciaEn)).toBe(Date.parse(VARIOS_DIAS.iniciaEn));
    expect(Date.parse(cuerpo.terminaEn)).toBe(Date.parse(VARIOS_DIAS.terminaEn));
    expect(cuerpo.motivo).toBe('Descanso');
  });

  it('abrir un bloqueo del mismo día hasta medianoche (12:00 a 24:00) y guardarlo sin cambios envía el mismo inicio y fin', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const api = conPendientes([]);
    api.responder(`GET /barberias/${ID}/bloqueos`, () => pagina([HASTA_MEDIANOCHE]));
    const PATCH = `PATCH /barberias/${ID}/bloqueos/${MEDIANOCHE_ID}`;
    api.responder(PATCH, () => json({ datos: HASTA_MEDIANOCHE }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Próximos cierres' });
    expect(lista).toHaveTextContent('Vie 4 dic · 12:00 a 24:00');
    fireEvent.click(
      within(lista).getByRole('link', {
        name: 'Editar el cierre del Vie 4 dic · 12:00 a 24:00',
      }),
    );

    expect(await screen.findByRole('heading', { name: 'Editar cierre' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cierre' }));

    expect(await screen.findByText('Guardamos los cambios del cierre.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes(PATCH);
    const cuerpo = solicitud?.cuerpo as { iniciaEn: string; terminaEn: string; motivo: string };
    expect(Date.parse(cuerpo.iniciaEn)).toBe(Date.parse(HASTA_MEDIANOCHE.iniciaEn));
    expect(Date.parse(cuerpo.terminaEn)).toBe(Date.parse(HASTA_MEDIANOCHE.terminaEn));
    expect(cuerpo.motivo).toBe('Mantenimiento');
  });

  it('409 BLOQUEO_REPETIDO al editar muestra su texto propio sin abrir el diálogo de choque', async () => {
    const api = conPendientes([]);
    const PATCH = `PATCH /barberias/${ID}/bloqueos/${BLOQUEO_DIA}`;
    api.responder(PATCH, () => errorApi('BLOQUEO_REPETIDO', 409));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Próximos cierres' });
    fireEvent.click(within(lista).getByRole('link', { name: /^Editar el cierre del/ }));
    await screen.findByRole('heading', { name: 'Editar cierre' });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cierre' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un bloqueo que cubre ese horario.',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('aprobar un bloqueo pendiente de varios días ya cubierto por un cierre general se aprueba y actualiza la lista', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const pendienteVarios = {
      ...VARIOS_DIAS,
      id: PENDIENTE_ID,
      barberoId: LUIS,
      estado: 'PENDIENTE' as const,
    };
    const api = conPendientes([pendienteVarios], []);
    api.responder(APROBAR, () => json({ datos: { ...pendienteVarios, estado: 'APROBADO' } }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Bloqueos por aprobar' });
    expect(lista).toHaveTextContent('Mié 23 dic 14:15 – Dom 27 dic');
    fireEvent.click(
      within(lista).getByRole('button', {
        name: 'Aprobar el bloqueo del Mié 23 dic 14:15 – Dom 27 dic',
      }),
    );

    expect(await screen.findByText('Aprobamos el bloqueo.')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Bloqueos por aprobar' })).not.toBeInTheDocument(),
    );
  });
});

describe('D-156: aprobar y rechazar en Cierres cuando la recarga ya no devuelve el bloqueo', () => {
  const PENDIENTE_2_ID = '6f1c2a40-0000-4000-8000-000000000a08';
  const PENDIENTE_2 = {
    ...PENDIENTE,
    id: PENDIENTE_2_ID,
    iniciaEn: '2026-12-16T20:00:00.000Z',
    terminaEn: '2026-12-16T21:00:00.000Z',
    motivo: 'Trámite',
  };

  it('al aprobar: muestra check, aviso, pliega la fila y mueve el foco al siguiente bloqueo aunque la recarga ya devolvió la lista sin él', async () => {
    const api = conPendientes([PENDIENTE, PENDIENTE_2], [PENDIENTE_2]);
    api.responder(APROBAR, () => json({ datos: { ...PENDIENTE, estado: 'APROBADO' } }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Bloqueos por aprobar' });
    const fila1 = lista.querySelector<HTMLElement>(`[data-bloqueo-id="${PENDIENTE_ID}"]`)!;
    fireEvent.click(within(fila1).getByRole('button', { name: /^Aprobar el bloqueo del/ }));

    expect(await within(fila1).findByTestId('check-bloqueo-resuelto')).toBeInTheDocument();
    expect(await screen.findByText('Aprobamos el bloqueo.')).toBeInTheDocument();
    await waitFor(() => expect(api.solicitudes(GET_PENDIENTES).length).toBeGreaterThanOrEqual(2));

    // La fila se mantiene montada hasta plegarse aunque el servidor ya devolvió [PENDIENTE_2].
    await waitFor(() => expect(fila1).toHaveAttribute('data-plegando', 'true'), { timeout: 1000 });
    await waitFor(
      () => expect(lista.querySelector(`[data-bloqueo-id="${PENDIENTE_ID}"]`)).toBeNull(),
      { timeout: 1500 },
    );

    const fila2 = lista.querySelector<HTMLElement>(`[data-bloqueo-id="${PENDIENTE_2_ID}"]`)!;
    const botonSiguiente = within(fila2).getByRole('button', { name: /^Aprobar el bloqueo del/ });
    expect(document.activeElement).toBe(botonSiguiente);
  });

  it('al rechazar: muestra check, aviso, pliega la fila y mueve el foco al siguiente bloqueo aunque la recarga ya devolvió la lista sin él', async () => {
    const api = conPendientes([PENDIENTE, PENDIENTE_2], [PENDIENTE_2]);
    api.responder(RECHAZAR, () => new Response(null, { status: 204 }));
    renderizarPanel('/horarios/cierres');

    const lista = await screen.findByRole('list', { name: 'Bloqueos por aprobar' });
    const fila1 = lista.querySelector<HTMLElement>(`[data-bloqueo-id="${PENDIENTE_ID}"]`)!;
    fireEvent.click(within(fila1).getByRole('button', { name: /^Rechazar el bloqueo del/ }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Rechazar bloqueo' }));

    expect(await within(fila1).findByTestId('check-bloqueo-resuelto')).toBeInTheDocument();
    expect(
      await screen.findByText('Rechazamos el bloqueo y le avisamos al barbero.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.solicitudes(GET_PENDIENTES).length).toBeGreaterThanOrEqual(2));

    await waitFor(() => expect(fila1).toHaveAttribute('data-plegando', 'true'), { timeout: 1000 });
    await waitFor(
      () => expect(lista.querySelector(`[data-bloqueo-id="${PENDIENTE_ID}"]`)).toBeNull(),
      { timeout: 1500 },
    );

    const fila2 = lista.querySelector<HTMLElement>(`[data-bloqueo-id="${PENDIENTE_2_ID}"]`)!;
    const botonSiguiente = within(fila2).getByRole('button', { name: /^Aprobar el bloqueo del/ });
    expect(document.activeElement).toBe(botonSiguiente);
  });
});
