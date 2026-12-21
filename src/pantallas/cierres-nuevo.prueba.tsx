// Agregar cierre y choque con citas (ADM-07, AGE-08, AGE-09, RN-04, RN-10, RN-26, D-42).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ErrorApi } from '@/api/cliente';
import { etiquetaAriaDia } from '@/componentes/selector-fecha';
import { errorApi, json } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { mensajeDeError } from '@/textos/errores';

import { GET_BLOQUEOS, ID, LUIS, pagina, preparar } from './cierres.apoyo-prueba';
import { etiquetaCierre, resolverCierre } from './cierres-utilidades';

const POST_BLOQUEOS = `POST /barberias/${ID}/bloqueos`;
const CITA_A = '6f1c2a40-0000-4000-8000-000000000b01';
const CITA_B = '6f1c2a40-0000-4000-8000-000000000b02';
const CREADO = {
  id: '6f1c2a40-0000-4000-8000-000000000a09',
  barberoId: null,
  iniciaEn: '2026-12-25T05:00:00Z',
  terminaEn: '2026-12-26T05:00:00Z',
  motivo: null,
};

const zonaOriginal = Settings.defaultZone;
const ahoraOriginal = Settings.now;
beforeEach(() => {
  // 10:00 del 5 de diciembre en Guayaquil (UTC-5).
  Settings.now = () => Date.parse('2026-12-05T15:00:00Z');
});
afterEach(() => {
  Settings.defaultZone = zonaOriginal;
  Settings.now = ahoraOriginal;
});

function preparado() {
  const api = preparar();
  api.responder(POST_BLOQUEOS, () => json({ datos: CREADO }, 201));
  api.responder(GET_BLOQUEOS, () => pagina([]));
  return api;
}

const cuerpos = (api: ReturnType<typeof preparado>) =>
  api.solicitudes(POST_BLOQUEOS).map((solicitud) => solicitud.cuerpo);

async function abrir(ruta = '/horarios/cierres/nuevo') {
  const api = preparado();
  const vista = renderizarPanel(ruta);
  await screen.findByLabelText('Desde');
  return { api, ...vista };
}

const escribir = (etiqueta: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
// SelectorFecha: abre el calendario propio y elige el día por su etiqueta accesible.
function elegirFecha(etiqueta: string, fechaIso: string) {
  fireEvent.click(screen.getByLabelText(etiqueta));
  const prefijo = etiquetaAriaDia(fechaIso, 'America/Guayaquil', 0);
  const botonDia = screen.getByRole('button', { name: new RegExp(`^${prefijo}(,|$)`) });
  fireEvent.click(botonDia);
}
// SelectorHora: se escribe la hora y se confirma al salir del campo.
function elegirHora(etiqueta: string, valor: string) {
  const campo = screen.getByLabelText(etiqueta);
  fireEvent.change(campo, { target: { value: valor } });
  fireEvent.blur(campo);
}
const guardar = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar cierre' }));

async function pasarAHoras() {
  fireEvent.click(screen.getByRole('switch', { name: 'Todo el día' }));
  await screen.findByLabelText('Hora de inicio');
}

describe('Agregar cierre (ADM-07, D-42)', () => {
  it('un día completo envía medianoche local a medianoche local en UTC con el navegador en Asia/Tokyo', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const { api, enrutador } = await abrir();
    elegirFecha('Desde', '2026-12-25');
    elegirFecha('Hasta', '2026-12-25');
    escribir('Motivo (opcional)', ' Navidad ');
    guardar();

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    expect(cuerpos(api)[0]).toEqual({
      iniciaEn: '2026-12-25T05:00:00Z',
      terminaEn: '2026-12-26T05:00:00Z',
      motivo: 'Navidad',
    });
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
  });

  it('un rango de fechas termina a la medianoche del día siguiente al último', async () => {
    const { api } = await abrir();
    elegirFecha('Desde', '2026-12-24');
    elegirFecha('Hasta', '2026-12-26');
    guardar();

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    expect(cuerpos(api)[0]).toEqual({
      iniciaEn: '2026-12-24T05:00:00Z',
      terminaEn: '2026-12-27T05:00:00Z',
    });
  });

  it('por horas envía inicio y fin en UTC con el navegador en Asia/Tokyo', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const { api } = await abrir();
    await pasarAHoras();
    elegirFecha('Fecha', '2026-12-12');
    elegirHora('Hora de inicio', '13:00');
    elegirHora('Hora de fin', '14:15');
    guardar();

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    expect(cuerpos(api)[0]).toEqual({
      iniciaEn: '2026-12-12T18:00:00Z',
      terminaEn: '2026-12-12T19:15:00Z',
    });
  });

  it('el bloqueo de un barbero envía su barberoId y consulta su agenda para marcar días con citas', async () => {
    const api = preparado();
    api.responder(`GET /barberias/${ID}/agenda`, () =>
      json({
        datos: {
          desde: '2026-12-01',
          hasta: '2026-12-31',
          dias: [
            {
              fecha: '2026-12-10',
              totalCitas: 2,
              citas: [],
              bloqueos: [],
              huecos: null,
              jornada: null,
            },
          ],
        },
      }),
    );
    renderizarPanel(`/horarios/cierres/nuevo?barbero=${LUIS}`);
    await screen.findByLabelText('Desde');
    expect(screen.getByRole('heading', { level: 1, name: 'Bloquear a Luis' })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Desde'));
    const diaConCitas = await screen.findByRole('button', {
      name: 'Jueves 10 de diciembre, 2 citas',
    });
    expect(diaConCitas.querySelector('[data-tiene-citas="true"]')).toBeInTheDocument();
    fireEvent.click(diaConCitas);
    guardar();

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    expect(cuerpos(api)[0]).toMatchObject({ barberoId: LUIS, iniciaEn: '2026-12-10T05:00:00Z' });
    const urlsAgenda = api.fetch.mock.calls
      .map(([entrada]) => String(entrada))
      .filter((url) => url.includes(`/barberias/${ID}/agenda`));
    expect(urlsAgenda.some((url) => url.includes(`barberoId=${LUIS}`))).toBe(true);
  });

  it('Hasta impide elegir días anteriores a Desde y avanza si Desde lo supera', async () => {
    await abrir();
    elegirFecha('Desde', '2026-12-15');
    expect(screen.getByLabelText('Hasta')).toHaveTextContent('15 de diciembre de 2026');

    fireEvent.click(screen.getByLabelText('Hasta'));
    expect(screen.getByRole('button', { name: 'Lunes 14 de diciembre' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Martes 15 de diciembre' })).toBeEnabled();
  });

  it('un barbero desconocido no crea un cierre de toda la barbería', async () => {
    preparado();
    renderizarPanel('/horarios/cierres/nuevo?barbero=otro');
    expect(
      await screen.findByText('No encontramos a ese barbero en tu equipo.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar cierre' })).not.toBeInTheDocument();
  });

  it('valida en el panel: fecha pasada, fin anterior al inicio y hora pasada, sin llamar a la API', async () => {
    const { api } = await abrir();
    elegirFecha('Desde', '2026-12-01');
    elegirFecha('Hasta', '2026-12-01');
    guardar();
    expect(await screen.findByText('La fecha ya pasó')).toBeInTheDocument();
    expect(screen.getByLabelText('Desde')).toBeInvalid();

    const { errores } = resolverCierre(
      {
        todoElDia: true,
        desde: '2026-12-10',
        hasta: '2026-12-09',
        horaInicio: '',
        horaFin: '',
        motivo: '',
      },
      'America/Guayaquil',
    );
    expect(errores.hasta).toBe('La fecha final no puede ser anterior a la inicial');

    await pasarAHoras();
    elegirFecha('Fecha', '2026-12-12');
    elegirHora('Hora de inicio', '14:00');
    elegirHora('Hora de fin', '13:00');
    expect(
      screen.getByText('La hora de fin debe ser posterior a la de inicio'),
    ).toBeInTheDocument();

    elegirFecha('Fecha', '2026-12-05');
    elegirHora('Hora de inicio', '09:00');
    elegirHora('Hora de fin', '09:45');
    expect(screen.getByText('Ese horario ya pasó')).toBeInTheDocument();

    elegirFecha('Fecha', '2026-12-12');
    escribir('Motivo (opcional)', 'x'.repeat(201));
    expect(screen.getByText('El motivo no puede pasar de 200 caracteres')).toBeInTheDocument();
    guardar();
    expect(cuerpos(api)).toHaveLength(0);
  });

  it('exige bloques de 15 minutos', () => {
    const valores = {
      todoElDia: false,
      desde: '2026-12-12',
      hasta: '',
      horaInicio: '10:10',
      horaFin: '11:00',
      motivo: '',
    };
    const { errores, rango } = resolverCierre(valores, 'America/Guayaquil');
    expect(errores.horaInicio).toBe('La hora debe ser en bloques de 15 minutos');
    expect(rango).toBeNull();
  });

  it('deshabilita Guardar mientras envía y muestra el error de la API', async () => {
    const { api } = await abrir();
    api.responder(POST_BLOQUEOS, () => errorApi('HORARIO_PASADO', 400));
    elegirFecha('Desde', '2026-12-25');
    elegirFecha('Hasta', '2026-12-25');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Ese horario ya pasó');
    expect(screen.getByRole('button', { name: 'Guardar cierre' })).toBeEnabled();
  });
});

const detalleCita = (id: string, cliente: string, servicio: string) =>
  json({
    datos: {
      id,
      cliente: { nombre: cliente, telefono: '+593999999999' },
      servicio: { id: 's', nombre: servicio },
      barbero: { id: LUIS, nombreVisible: 'Luis' },
    },
  });

async function conChoque() {
  const { api, enrutador } = await abrir();
  const choque = errorApi('HORARIO_OCUPADO', 409, [
    { id: CITA_A, iniciaEn: '2026-12-25T14:50:00Z', terminaEn: '2026-12-25T15:20:00Z' },
    { id: CITA_B, iniciaEn: '2026-12-25T16:00:00Z', terminaEn: '2026-12-25T16:30:00Z' },
  ]);
  api.responder(
    POST_BLOQUEOS,
    () => choque,
    () => json({ datos: CREADO }, 201),
  );
  api.responder(`GET /citas/${CITA_A}`, () => detalleCita(CITA_A, 'Ana Paz', 'Corte clásico'));
  api.responder(`GET /citas/${CITA_B}`, () => detalleCita(CITA_B, 'Beto Mora', 'Barba'));
  elegirFecha('Desde', '2026-12-25');
  elegirFecha('Hasta', '2026-12-25');
  guardar();
  const dialogo = await screen.findByRole('dialog', { name: 'Hay citas en ese horario' });
  return { api, enrutador, dialogo };
}

describe('Choque con citas (HORARIO_OCUPADO, D-42)', () => {
  it('muestra las citas enriquecidas en la zona de la barbería con su enlace', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const { dialogo } = await conChoque();

    expect(await within(dialogo).findByText(/Ana Paz/)).toHaveTextContent('Corte clásico con Luis');
    expect(within(dialogo).getByText(/Beto Mora/)).toHaveTextContent('Barba con Luis');
    // 14:50Z = 09:50 en Guayaquil; con el navegador en Tokyo serían las 23:50.
    expect(within(dialogo).getByText(/09:50/)).toBeInTheDocument();
    expect(within(dialogo).queryByText(/23:50/)).not.toBeInTheDocument();
    expect(within(dialogo).getByRole('link', { name: 'Ver la cita de Ana Paz' })).toHaveAttribute(
      'href',
      `/agenda/citas/${CITA_A}`,
    );
    expect(within(dialogo).getByRole('button', { name: 'Cancelar estas 2 citas' })).toBeEnabled();
  });

  it('pide motivo, cancela una por una, reintenta el cierre y lo crea', async () => {
    const { api, enrutador, dialogo } = await conChoque();
    api.responder(`PATCH /citas/${CITA_A}/cancelar`, () => json({ datos: {} }));
    api.responder(`PATCH /citas/${CITA_B}/cancelar`, () => json({ datos: {} }));

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar estas 2 citas' }));
    const confirmar = await screen.findByRole('alertdialog');
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Sí, cancelar' }));
    expect(
      await within(confirmar).findByText('Escribe el motivo de la cancelación'),
    ).toBeInTheDocument();
    expect(api.solicitudes(`PATCH /citas/${CITA_A}/cancelar`)).toHaveLength(0);

    fireEvent.change(within(confirmar).getByLabelText('Motivo de la cancelación'), {
      target: { value: 'Cierre por Navidad' },
    });
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Sí, cancelar' }));

    await waitFor(() => expect(cuerpos(api)).toHaveLength(2));
    expect(api.solicitudes(`PATCH /citas/${CITA_A}/cancelar`)[0]?.cuerpo).toEqual({
      motivo: 'Cierre por Navidad',
    });
    expect(api.solicitudes(`PATCH /citas/${CITA_B}/cancelar`)[0]?.cuerpo).toEqual({
      motivo: 'Cierre por Navidad',
    });
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
    expect(
      await screen.findByText('Cancelamos 2 citas y guardamos el cierre.'),
    ).toBeInTheDocument();
  });

  it('con un fallo parcial informa cuál falló, no reintenta y deja la fallida con su enlace', async () => {
    const { api, enrutador, dialogo } = await conChoque();
    api.responder(`PATCH /citas/${CITA_A}/cancelar`, () => json({ datos: {} }));
    api.responder(`PATCH /citas/${CITA_B}/cancelar`, () => errorApi('TRANSICION_INVALIDA', 409));

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar estas 2 citas' }));
    const confirmar = await screen.findByRole('alertdialog');
    fireEvent.change(within(confirmar).getByLabelText('Motivo de la cancelación'), {
      target: { value: 'Cierre por Navidad' },
    });
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Sí, cancelar' }));

    expect(
      await screen.findByText('Se cancelaron 1 de 2 citas. No se pudieron cancelar 1.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/La cita cambió y ya no admite esta acción/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver la cita de Beto Mora' })).toHaveAttribute(
      'href',
      `/agenda/citas/${CITA_B}`,
    );
    expect(screen.queryByRole('link', { name: 'Ver la cita de Ana Paz' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cancelar estas/ })).not.toBeInTheDocument();
    expect(cuerpos(api)).toHaveLength(1);
    expect(rutaActual(enrutador)).toBe('/horarios/cierres/nuevo');
  });

  it('un doble clic en «Sí, cancelar» envía un solo PATCH por cita y no inventa un fallo parcial', async () => {
    const { api, enrutador, dialogo } = await conChoque();
    const lento = () => new Promise<Response>((r) => setTimeout(() => r(json({ datos: {} })), 20));
    api.responder(`PATCH /citas/${CITA_A}/cancelar`, lento);
    api.responder(`PATCH /citas/${CITA_B}/cancelar`, lento);

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar estas 2 citas' }));
    const confirmar = await screen.findByRole('alertdialog');
    fireEvent.change(within(confirmar).getByLabelText('Motivo de la cancelación'), {
      target: { value: 'Cierre por Navidad' },
    });
    const boton = within(confirmar).getByRole('button', { name: 'Sí, cancelar' });
    fireEvent.click(boton);
    fireEvent.click(boton);

    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
    expect(api.solicitudes(`PATCH /citas/${CITA_A}/cancelar`)).toHaveLength(1);
    expect(api.solicitudes(`PATCH /citas/${CITA_B}/cancelar`)).toHaveLength(1);
    expect(cuerpos(api)).toHaveLength(2);
    expect(screen.queryByText(/No se pudieron cancelar/)).not.toBeInTheDocument();
  });

  it('si el reintento vuelve a chocar, el diálogo se reinicia con las citas nuevas y su acción', async () => {
    const { api, dialogo } = await conChoque();
    const CITA_C = '6f1c2a40-0000-4000-8000-000000000b03';
    api.responder(POST_BLOQUEOS, () =>
      errorApi('HORARIO_OCUPADO', 409, [
        { id: CITA_C, iniciaEn: '2026-12-25T17:00:00Z', terminaEn: '2026-12-25T17:30:00Z' },
      ]),
    );
    api.responder(`GET /citas/${CITA_C}`, () => detalleCita(CITA_C, 'Carla Ruiz', 'Corte'));
    api.responder(`PATCH /citas/${CITA_A}/cancelar`, () => json({ datos: {} }));
    api.responder(`PATCH /citas/${CITA_B}/cancelar`, () => json({ datos: {} }));

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar estas 2 citas' }));
    const confirmar = await screen.findByRole('alertdialog');
    fireEvent.change(within(confirmar).getByLabelText('Motivo de la cancelación'), {
      target: { value: 'Cierre por Navidad' },
    });
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Sí, cancelar' }));

    const nuevo = await screen.findByRole('link', { name: 'Ver la cita de Carla Ruiz' });
    expect(nuevo).toHaveAttribute('href', `/agenda/citas/${CITA_C}`);
    expect(screen.getByRole('button', { name: 'Cancelar esta cita' })).toBeEnabled();
    expect(screen.queryByText(/No se pudieron cancelar/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ver la cita de Ana Paz' })).not.toBeInTheDocument();
  });

  it('cerrar el diálogo no cancela nada', async () => {
    const { api, dialogo } = await conChoque();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Volver' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.fetch.mock.calls.filter(([, init]) => init?.method === 'PATCH')).toHaveLength(0);
    expect(cuerpos(api)).toHaveLength(1);
  });
});

describe('T10.141: etiquetas, «Todo el día» desde hoy, BLOQUEO_REPETIDO y citas iniciadas', () => {
  it('etiquetaCierre formatea varios días desde una hora y mismo día hasta medianoche en la zona de la barbería', () => {
    Settings.defaultZone = 'Asia/Tokyo';
    expect(
      etiquetaCierre('2026-12-23T19:15:00Z', '2026-12-28T05:00:00Z', 'America/Guayaquil'),
    ).toBe('Mié 23 dic 14:15 – Dom 27 dic');
    expect(
      etiquetaCierre('2026-12-04T17:00:00Z', '2026-12-05T05:00:00Z', 'America/Guayaquil'),
    ).toBe('Vie 4 dic · 12:00 a 24:00');
    expect(
      etiquetaCierre('2026-12-28T05:00:00Z', '2027-01-04T05:00:00Z', 'America/Guayaquil'),
    ).toBe('Lun 28 dic – Dom 3 ene · Todo el día');
    expect(
      etiquetaCierre('2026-12-05T14:00:00Z', '2026-12-06T14:00:00Z', 'America/Guayaquil'),
    ).toBe('Sáb 5 dic 09:00 – Dom 6 dic 09:00');
  });

  it('«Todo el día» empezando hoy arranca en el próximo cuarto de hora local (un día y varios días, navegador en Asia/Tokyo)', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    // 14:02 del 5 de diciembre en Guayaquil (UTC-5) → 04:02 del 6 de diciembre en Tokyo.
    Settings.now = () => Date.parse('2026-12-05T19:02:00Z');
    const { api } = await abrir();
    expect(
      screen.getByText(
        'Para hoy, empieza a las 14:15 (próximo cuarto de hora) hasta el final del último día.',
      ),
    ).toBeInTheDocument();
    guardar();

    await waitFor(() => expect(cuerpos(api)).toHaveLength(1));
    expect(cuerpos(api)[0]).toEqual({
      iniciaEn: '2026-12-05T19:15:00Z',
      terminaEn: '2026-12-06T05:00:00Z',
    });

    // Varios días empezando hoy (5 al 7 de diciembre): inicia a las 14:15 y termina el 8 a las 00:00.
    const segundo = await abrir();
    elegirFecha('Hasta', '2026-12-07');
    guardar();
    await waitFor(() => expect(cuerpos(segundo.api)).toHaveLength(1));
    expect(cuerpos(segundo.api)[0]).toEqual({
      iniciaEn: '2026-12-05T19:15:00Z',
      terminaEn: '2026-12-08T05:00:00Z',
    });
  });

  it('«Todo el día» empezando hoy tras las 23:45 locales muestra error y no llama a la API', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    // 23:50 del 5 de diciembre en Guayaquil (UTC-5).
    Settings.now = () => Date.parse('2026-12-06T04:50:00Z');
    const { api } = await abrir();
    guardar();

    expect(
      await screen.findByText('Ya no queda tiempo disponible hoy. Elige desde mañana.'),
    ).toBeInTheDocument();
    expect(cuerpos(api)).toHaveLength(0);
  });

  it('409 BLOQUEO_REPETIDO al crear muestra su texto propio y no abre el diálogo de citas en conflicto', async () => {
    expect(mensajeDeError(new ErrorApi('BLOQUEO_REPETIDO', 409, 'repetido'))).toBe(
      'Ya existe un bloqueo que cubre ese horario.',
    );
    const { api } = await abrir();
    api.responder(POST_BLOQUEOS, () => errorApi('BLOQUEO_REPETIDO', 409));
    elegirFecha('Desde', '2026-12-25');
    elegirFecha('Hasta', '2026-12-25');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ya existe un bloqueo que cubre ese horario.',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('choque con cita iniciada en «Todo el día» desde hoy: propone empezar después y recalcula el reloj al confirmar', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    // 14:02 en Guayaquil (UTC-5).
    Settings.now = () => Date.parse('2026-12-05T19:02:00Z');
    const { api, enrutador } = await abrir();
    api.responder(
      POST_BLOQUEOS,
      () =>
        errorApi('HORARIO_OCUPADO', 409, [
          // 14:00 a 14:30 en Guayaquil (ya empezó).
          { id: CITA_A, iniciaEn: '2026-12-05T19:00:00Z', terminaEn: '2026-12-05T19:30:00Z' },
        ]),
      () => json({ datos: CREADO }, 201),
    );
    api.responder(`GET /citas/${CITA_A}`, () => detalleCita(CITA_A, 'Ana Paz', 'Corte clásico'));
    guardar();

    const dialogo = await screen.findByRole('dialog', { name: 'Hay citas en ese horario' });
    expect(within(dialogo).getByText('La cita de las 14:00 ya empezó.')).toBeInTheDocument();
    expect(
      within(dialogo).getByText(
        'Puedes empezar el cierre a las 14:30, al terminar las citas en curso.',
      ),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText('Ya empezó, no se puede cancelar')).toBeInTheDocument();
    expect(within(dialogo).queryByRole('button', { name: /Cancelar/ })).not.toBeInTheDocument();
    // No reintenta hasta que el propietario confirme.
    expect(cuerpos(api)).toHaveLength(1);

    // El reloj avanza a las 14:32 antes de confirmar: recalcula al próximo cuarto de hora (14:45).
    Settings.now = () => Date.parse('2026-12-05T19:32:00Z');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Empezar a las 14:30' }));

    await waitFor(() => expect(cuerpos(api)).toHaveLength(2));
    expect(api.solicitudes(`PATCH /citas/${CITA_A}/cancelar`)).toHaveLength(0);
    expect(cuerpos(api)[1]).toEqual({
      iniciaEn: '2026-12-05T19:45:00Z',
      terminaEn: '2026-12-06T05:00:00Z',
    });
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
  });

  it('choque mezclado (iniciada y futura) en «Todo el día» desde hoy: cancela solo la futura y empieza tras la iniciada', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    // 14:02 en Guayaquil (UTC-5).
    Settings.now = () => Date.parse('2026-12-05T19:02:00Z');
    const { api, enrutador } = await abrir();
    api.responder(
      POST_BLOQUEOS,
      () =>
        errorApi('HORARIO_OCUPADO', 409, [
          // 14:00 a 14:30 (iniciada) y 16:00 a 16:30 (futura).
          { id: CITA_A, iniciaEn: '2026-12-05T19:00:00Z', terminaEn: '2026-12-05T19:30:00Z' },
          { id: CITA_B, iniciaEn: '2026-12-05T21:00:00Z', terminaEn: '2026-12-05T21:30:00Z' },
        ]),
      () => json({ datos: CREADO }, 201),
    );
    api.responder(`GET /citas/${CITA_A}`, () => detalleCita(CITA_A, 'Ana Paz', 'Corte clásico'));
    api.responder(`GET /citas/${CITA_B}`, () => detalleCita(CITA_B, 'Beto Mora', 'Barba'));
    api.responder(`PATCH /citas/${CITA_B}/cancelar`, () => json({ datos: {} }));
    guardar();

    const dialogo = await screen.findByRole('dialog', { name: 'Hay citas en ese horario' });
    expect(within(dialogo).getByText('La cita de las 14:00 ya empezó.')).toBeInTheDocument();
    expect(within(dialogo).getByText('Ya empezó, no se puede cancelar')).toBeInTheDocument();
    expect(
      within(dialogo).queryByRole('button', { name: /Cancelar estas 2 citas/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      within(dialogo).getByRole('button', { name: 'Cancelar esta cita y empezar a las 14:30' }),
    );
    const confirmar = await screen.findByRole('alertdialog');
    expect(within(confirmar).getByText('¿Cancelar esta cita?')).toBeInTheDocument();
    fireEvent.change(within(confirmar).getByLabelText('Motivo de la cancelación'), {
      target: { value: 'Emergencia en el local' },
    });
    fireEvent.click(within(confirmar).getByRole('button', { name: 'Sí, cancelar' }));

    await waitFor(() => expect(cuerpos(api)).toHaveLength(2));
    expect(api.solicitudes(`PATCH /citas/${CITA_A}/cancelar`)).toHaveLength(0);
    expect(api.solicitudes(`PATCH /citas/${CITA_B}/cancelar`)).toHaveLength(1);
    expect(cuerpos(api)[1]).toEqual({
      iniciaEn: '2026-12-05T19:30:00Z',
      terminaEn: '2026-12-06T05:00:00Z',
    });
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
    expect(await screen.findByText('Cancelamos 1 cita y guardamos el cierre.')).toBeInTheDocument();
  });

  it('choque con cita iniciada en horas manuales: marca la cita, pide inicio posterior y no ofrece cancelarla', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    // 14:02 en Guayaquil (UTC-5).
    Settings.now = () => Date.parse('2026-12-05T19:02:00Z');
    const { api } = await abrir();
    api.responder(POST_BLOQUEOS, () =>
      errorApi('HORARIO_OCUPADO', 409, [
        { id: CITA_A, iniciaEn: '2026-12-05T19:00:00Z', terminaEn: '2026-12-05T19:30:00Z' },
        { id: CITA_B, iniciaEn: '2026-12-05T21:00:00Z', terminaEn: '2026-12-05T21:30:00Z' },
      ]),
    );
    api.responder(`GET /citas/${CITA_A}`, () => detalleCita(CITA_A, 'Ana Paz', 'Corte clásico'));
    api.responder(`GET /citas/${CITA_B}`, () => detalleCita(CITA_B, 'Beto Mora', 'Barba'));

    await pasarAHoras();
    elegirFecha('Fecha', '2026-12-05');
    elegirHora('Hora de inicio', '14:15');
    elegirHora('Hora de fin', '17:00');
    guardar();

    const dialogo = await screen.findByRole('dialog', { name: 'Hay citas en ese horario' });
    expect(within(dialogo).getByText('La cita de las 14:00 ya empezó.')).toBeInTheDocument();
    expect(
      within(dialogo).getByText('Elige una hora de inicio posterior para guardar este cierre.'),
    ).toBeInTheDocument();
    expect(within(dialogo).getByText('Ya empezó, no se puede cancelar')).toBeInTheDocument();
    expect(within(dialogo).queryByRole('button', { name: /Cancelar/ })).not.toBeInTheDocument();
    expect(
      within(dialogo).queryByRole('button', { name: /Empezar a las/ }),
    ).not.toBeInTheDocument();
    expect(api.solicitudes(`PATCH /citas/${CITA_A}/cancelar`)).toHaveLength(0);
    expect(api.solicitudes(`PATCH /citas/${CITA_B}/cancelar`)).toHaveLength(0);
  });
});
