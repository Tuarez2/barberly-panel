// Detalle de cita en panel lateral y Reasignar (ADM-09, AGE-03, AGE-04, AGE-05, RN-PNL-B, D-38, D-64).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const ID = corteFino.barberia.id;
const LUIS = '6f1c2a40-0000-4000-8000-000000000511';
const DIEGO = '6f1c2a40-0000-4000-8000-000000000512';
const TOMAS = '6f1c2a40-0000-4000-8000-000000000513';
const PEDRO = '6f1c2a40-0000-4000-8000-000000000514';
const SERVICIO = '6f1c2a40-0000-4000-8000-000000000601';
const CITA = '6f1c2a40-0000-4000-8000-000000000901';
// Ahora: 15:30 del 5 de diciembre en Guayaquil (UTC-5).
const FUTURA = '2026-12-06T04:50:00.000Z'; // 23:50 del 5 en Guayaquil (en Tokio ya es 6)
const PASADA = '2026-12-05T14:00:00.000Z'; // 09:00

const barberos = [
  { id: LUIS, nombreVisible: 'Luis', urlFoto: null, servicios: [SERVICIO] },
  { id: DIEGO, nombreVisible: 'Diego', urlFoto: null, servicios: [SERVICIO] },
  { id: TOMAS, nombreVisible: 'Tomás', urlFoto: null, servicios: [SERVICIO] },
  { id: PEDRO, nombreVisible: 'Pedro', urlFoto: null, servicios: [] },
];

function detalle(sobre: Record<string, unknown> = {}) {
  const iniciaEn = (sobre.iniciaEn as string | undefined) ?? FUTURA;
  return {
    id: CITA,
    estado: 'CONFIRMADA',
    iniciaEn,
    terminaEn: new Date(Date.parse(iniciaEn) + 45 * 60000).toISOString(),
    duracionReserva: 45,
    precioReserva: '12.00',
    notas: 'Corte bajo',
    anticipoVenceEn: null,
    barberia: {
      id: ID,
      nombre: 'Corte Fino',
      direccion: 'Calle 1',
      telefono: '+593990000000',
      urlPortada: null,
      zonaHoraria: 'America/Guayaquil',
      latitud: null,
      longitud: null,
    },
    servicio: { id: SERVICIO, nombre: 'Corte y barba' },
    barbero: { id: LUIS, nombreVisible: 'Luis', urlFoto: null },
    canceladaEn: null,
    motivoCancelacion: null,
    puedeCancelar: true,
    cancelableHastaEn: null,
    anticipoPagado: null,
    urlFotoReferencia: null,
    tieneResena: false,
    puedeResenar: false,
    resena: null,
    cliente: { nombre: 'Pablo Ruiz', telefono: '099 555 0188' },
    pendienteDeCierre: false,
    montoSugerido: '12.00',
    pago: null,
    ...sobre,
  };
}

const citaAgenda = (iniciaEn: string) => ({
  id: CITA,
  estado: 'CONFIRMADA',
  iniciaEn,
  terminaEn: new Date(Date.parse(iniciaEn) + 45 * 60000).toISOString(),
  pendienteDeCierre: false,
  cliente: { nombre: 'Pablo Ruiz', telefono: null },
  servicio: { id: SERVICIO, nombre: 'Corte y barba' },
  barbero: { id: LUIS, nombreVisible: 'Luis' },
});

const miembro = (n: number, nombre: string, barberoId: string) => ({
  membresiaId: `6f1c2a40-0000-4000-8000-00000000070${n}`,
  rol: 'BARBERO',
  estado: 'ACTIVO',
  usuario: { nombre, correo: `${nombre.toLowerCase()}@correo.com` },
  barbero: {
    id: barberoId,
    nombreVisible: nombre,
    urlFoto: null,
    puedeEditarHorario: false,
    servicios: [],
  },
  citasFuturas: 0,
});

function abrir(ruta: string, sobre: Record<string, unknown> = {}, fecha = '2026-12-05') {
  const api = conSesionGuardada(perfilCon([corteFino]));
  const datos = detalle(sobre);
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
  );
  const personal = [miembro(2, 'Luis', LUIS), miembro(3, 'Diego', DIEGO)];
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
  );
  api.responder(`GET /barberias/${ID}/agenda`, () =>
    json({
      datos: {
        desde: fecha,
        hasta: fecha,
        dias: [
          {
            fecha,
            totalCitas: 1,
            citas: [citaAgenda(datos.iniciaEn)],
            bloqueos: [],
            huecos: null,
            barberos: [
              {
                barberoId: LUIS,
                nombreVisible: 'Luis',
                urlFoto: null,
                jornada: { inicio: '08:00', fin: '20:00' },
                pausas: [],
                huecos: [],
                motivo: null,
              },
              {
                barberoId: DIEGO,
                nombreVisible: 'Diego',
                urlFoto: null,
                jornada: { inicio: '08:00', fin: '20:00' },
                pausas: [],
                huecos: [],
                motivo: null,
              },
            ],
          },
        ],
      },
    }),
  );
  api.responder(`GET /citas/${CITA}`, () => json({ datos }));
  api.responder(`GET /citas/${CITA}/ficha-estilo`, () =>
    json({
      datos: {
        citaId: CITA,
        notas: 'Corte bajo',
        urlFotoReferencia: 'http://fotos.prueba/ref.jpg',
        ultimoServicio: null,
      },
    }),
  );
  api.responder(`GET /barberias/${ID}/barberos`, () =>
    json({ datos: barberos, meta: { total: barberos.length } }),
  );
  return { api, ...renderizarPanel(ruta) };
}

const RUTA = `/agenda/citas/${CITA}?vista=dia&fecha=2026-12-05&barbero=${LUIS}`;
const ahoraOriginal = Settings.now;

beforeEach(() => {
  localStorage.clear();
  Settings.now = () => Date.parse('2026-12-05T20:30:00Z');
});
afterEach(() => {
  Settings.now = ahoraOriginal;
  vi.unstubAllGlobals();
});

describe('Detalle de cita en panel lateral (AGE-03, AGE-04)', () => {
  it('se abre sobre la agenda, que sigue visible, con cliente, teléfono, ficha y foto', async () => {
    abrir(RUTA);
    const panel = await screen.findByRole('dialog');
    expect(await within(panel).findByText('Pablo Ruiz')).toBeInTheDocument();
    expect(within(panel).getByText('Confirmada')).toBeInTheDocument();
    expect(within(panel).getByText('Corte y barba')).toBeInTheDocument();
    expect(within(panel).getByText('$12.00')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: 'Llamar al 099 555 0188' })).toHaveAttribute(
      'href',
      'tel:0995550188',
    );
    expect(within(panel).getByText('Corte bajo')).toBeInTheDocument();
    expect(
      await within(panel).findByRole('img', { name: 'Foto de referencia' }),
    ).toBeInTheDocument();
    // La agenda sigue montada debajo.
    expect(await screen.findByTestId('agenda-dia')).toBeInTheDocument();
  });

  it('muestra la hora en la zona de la barbería y no en la del navegador (RN-38)', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    try {
      abrir(RUTA);
      const panel = await screen.findByRole('dialog');
      // 04:50Z = 23:50 del 5 de diciembre en Guayaquil.
      expect(await within(panel).findByText(/sáb 5 dic 2026 · 23:50 a 00:35/)).toBeInTheDocument();
    } finally {
      Settings.defaultZone = 'system';
    }
  });

  it('Esc cierra el panel, conserva la URL de la agenda y devuelve el foco a la cita', async () => {
    const { enrutador } = abrir(
      `/agenda?vista=dia&fecha=2026-12-06&barbero=${LUIS}`,
      {},
      '2026-12-06',
    );
    const boton = await screen.findByRole('button', { name: /Cita de Pablo Ruiz/ });
    boton.focus();
    fireEvent.click(boton);
    const panel = await screen.findByRole('dialog');
    await waitFor(() => expect(enrutador.state.location.pathname).toBe(`/agenda/citas/${CITA}`));
    expect(enrutador.state.location.search).toContain('vista=dia');
    fireEvent.keyDown(panel, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(enrutador.state.location.pathname).toBe('/agenda');
    expect(enrutador.state.location.search).toContain('fecha=2026-12-06');
    expect(enrutador.state.location.search).toContain(`barbero=${LUIS}`);
    await waitFor(() => expect(document.activeElement).toBe(boton));
  });

  it('cita inexistente: mensaje claro', async () => {
    const { api } = abrir(RUTA);
    api.responder(`GET /citas/${CITA}`, () => errorApi('NO_ENCONTRADO', 404));
    expect(
      await screen.findByText('La cita no existe o ya no está disponible'),
    ).toBeInTheDocument();
  });

  it('error de carga con reintento', async () => {
    const { api } = abrir(RUTA);
    api.responder(
      `GET /citas/${CITA}`,
      () => errorApi('ERROR_INTERNO', 500),
      () => json({ datos: detalle() }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Pablo Ruiz')).toBeInTheDocument();
  });
});

describe('Acciones según el estado (AGE-05, ADM-09, RN-16, RN-19)', () => {
  it('confirmada futura: Reasignar y Cancelar, sin Completar y con la hora desde la que se podrá', async () => {
    abrir(RUTA);
    const panel = await screen.findByRole('dialog');
    expect(
      await within(panel).findByRole('button', { name: 'Reasignar a otro barbero' }),
    ).toBeVisible();
    expect(within(panel).getByRole('button', { name: 'Cancelar cita' })).toBeVisible();
    expect(within(panel).queryByRole('button', { name: 'Completar' })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Marcar ausente' })).toBeNull();
    expect(
      within(panel).getByText(/Podrás completarla o marcarla como ausente desde las 23:50/),
    ).toBeInTheDocument();
  });

  it('una cita pasada no muestra Reasignar ni Cancelar, sí Completar y Ausente', async () => {
    abrir(RUTA, { iniciaEn: PASADA });
    const panel = await screen.findByRole('dialog');
    expect(await within(panel).findByRole('button', { name: 'Completar' })).toBeVisible();
    expect(within(panel).getByRole('button', { name: 'Marcar ausente' })).toBeVisible();
    expect(within(panel).queryByRole('button', { name: /Reasignar/ })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Cancelar cita' })).toBeNull();
  });

  it.each(['CANCELADA', 'COMPLETADA', 'AUSENTE'])('%s no muestra acciones', async (estado) => {
    abrir(RUTA, { estado, iniciaEn: PASADA, motivoCancelacion: 'Se enfermó' });
    const panel = await screen.findByRole('dialog');
    await within(panel).findByText('Pablo Ruiz');
    expect(
      within(panel).queryByRole('button', { name: /Completar|ausente|Reasignar|Cancelar cita/ }),
    ).toBeNull();
  });

  it('Cancelar pide el motivo y lo envía', async () => {
    const { api, enrutador } = abrir(RUTA);
    api.responder(`PATCH /citas/${CITA}/cancelar`, () =>
      json({ datos: detalle({ estado: 'CANCELADA' }) }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar cita' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar la cita' }));
    expect(
      await within(dialogo).findByText('Escribe el motivo de la cancelación'),
    ).toBeInTheDocument();
    expect(api.solicitudes(`PATCH /citas/${CITA}/cancelar`)).toHaveLength(0);
    fireEvent.change(within(dialogo).getByLabelText('Motivo'), {
      target: { value: 'Cliente avisó' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar la cita' }));
    await waitFor(() =>
      expect(api.solicitudes(`PATCH /citas/${CITA}/cancelar`)[0]?.cuerpo).toEqual({
        motivo: 'Cliente avisó',
      }),
    );
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/agenda'));
    expect(await screen.findByText('Cita cancelada')).toBeInTheDocument();
  });

  it('Completar envía método y monto sugerido', async () => {
    const { api } = abrir(RUTA, { iniciaEn: PASADA });
    api.responder(`PATCH /citas/${CITA}/estado`, () =>
      json({ datos: detalle({ estado: 'COMPLETADA' }) }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Completar' }));
    const dialogo = await screen.findByRole('dialog', { name: 'Completar cita' });
    expect(within(dialogo).getByText('Monto sugerido: $12.00')).toBeInTheDocument();
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Completar cita' }));
    await waitFor(() =>
      expect(api.solicitudes(`PATCH /citas/${CITA}/estado`)[0]?.cuerpo).toEqual({
        estado: 'COMPLETADA',
        metodo: 'EFECTIVO',
        monto: '12.00',
      }),
    );
    expect(await screen.findByText('Cita completada')).toBeInTheDocument();
  });
});

describe('Marcar ausente con confirmación (AGE-05, D-105, T10.100)', () => {
  const abrirDialogo = async (sobre: Record<string, unknown> = {}) => {
    const resultado = abrir(RUTA, { iniciaEn: PASADA, ...sobre });
    const panel = await screen.findByRole('dialog');
    fireEvent.click(await within(panel).findByRole('button', { name: 'Marcar ausente' }));
    const dialogo = await screen.findByRole('alertdialog', { name: '¿Marcar ausente?' });
    return { ...resultado, dialogo };
  };

  it('abre un diálogo accesible que nombra al cliente y no envía nada todavía', async () => {
    const { api, dialogo } = await abrirDialogo();

    expect(dialogo).toHaveAccessibleDescription(/Se registrará la ausencia de Pablo Ruiz/);
    // El foco va a la acción segura y el botón principal dice la acción, sin «Sí».
    expect(within(dialogo).getByRole('button', { name: 'Volver' })).toHaveFocus();
    const principal = within(dialogo).getByRole('button', { name: 'Marcar ausente' });
    expect(principal).toBeEnabled();
    // Tono normal: la ausencia no borra datos, así que no usa el rojo destructivo.
    expect(principal).not.toHaveClass('bg-error');
    expect(within(dialogo).queryByRole('button', { name: /^(Sí|Aceptar)/ })).toBeNull();
    expect(api.solicitudes(`PATCH /citas/${CITA}/estado`)).toHaveLength(0);
  });

  it('Escape y Volver cierran sin enviar nada', async () => {
    const { api, dialogo } = await abrirDialogo();

    fireEvent.keyDown(dialogo, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    const panel = screen.getByRole('dialog');
    fireEvent.click(within(panel).getByRole('button', { name: 'Marcar ausente' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Volver' }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(api.solicitudes(`PATCH /citas/${CITA}/estado`)).toHaveLength(0);
  });

  it('confirmar envía AUSENTE una sola vez aunque se toque dos veces, avisa y vuelve a la agenda', async () => {
    const { api, dialogo, enrutador } = await abrirDialogo();
    let terminar = () => {};
    api.responder(
      `PATCH /citas/${CITA}/estado`,
      () =>
        new Promise<Response>((resolver) => {
          terminar = () => resolver(json({ datos: detalle({ estado: 'AUSENTE' }) }));
        }),
    );

    const confirmar = within(dialogo).getByRole('button', { name: 'Marcar ausente' });
    fireEvent.click(confirmar);
    fireEvent.click(confirmar);
    expect(await within(dialogo).findByRole('button', { name: 'Marcando…' })).toBeDisabled();
    terminar();

    expect(await screen.findByText('Cita marcada como ausente')).toBeInTheDocument();
    expect(api.solicitudes(`PATCH /citas/${CITA}/estado`)).toHaveLength(1);
    expect(api.solicitudes(`PATCH /citas/${CITA}/estado`)[0]?.cuerpo).toEqual({
      estado: 'AUSENTE',
    });
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/agenda'));
  });

  it('si la API rechaza, el error se ve dentro del diálogo y se puede reintentar', async () => {
    const { api, dialogo } = await abrirDialogo();
    api.responder(
      `PATCH /citas/${CITA}/estado`,
      () => errorApi('TRANSICION_INVALIDA', 409),
      () => json({ datos: detalle({ estado: 'AUSENTE' }) }),
    );

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Marcar ausente' }));

    expect(
      await within(dialogo).findByText(/La cita cambió y ya no admite esta acción/),
    ).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    const reintentar = within(dialogo).getByRole('button', { name: 'Marcar ausente' });
    await waitFor(() => expect(reintentar).toBeEnabled());
    fireEvent.click(reintentar);
    expect(await screen.findByText('Cita marcada como ausente')).toBeInTheDocument();
  });
});

describe('Reasignar (ADM-09, RN-PNL-B, D-64)', () => {
  const RUTA_REASIGNAR = `/agenda/citas/${CITA}/reasignar?vista=dia&fecha=2026-12-05`;

  function conDisponibilidad(api: ReturnType<typeof abrir>['api']) {
    // Orden de las consultas: Diego y Tomás (Luis es el actual y Pedro no ofrece el servicio).
    api.responder(
      `GET /barberias/${ID}/disponibilidad`,
      () => json({ datos: { fecha: '2026-12-05', horarios: [{ iniciaEn: FUTURA }] } }),
      () => json({ datos: { fecha: '2026-12-05', horarios: [] } }),
    );
  }

  it('deshabilita a los no disponibles con su motivo visible', async () => {
    const { api } = abrir(RUTA_REASIGNAR);
    conDisponibilidad(api);
    const panel = await screen.findByRole('dialog');
    const diego = await within(panel).findByRole('radio', { name: /Diego/ });
    await waitFor(() => expect(diego).toBeEnabled());
    const tomas = within(panel).getByRole('radio', { name: /Tomás/ });
    await waitFor(() => expect(tomas).toBeDisabled());
    expect(tomas).toHaveAccessibleDescription('No está libre a esa hora');
    expect(within(panel).getByRole('radio', { name: /Pedro/ })).toBeDisabled();
    expect(within(panel).getByText('No ofrece este servicio')).toBeVisible();
    expect(within(panel).getByRole('radio', { name: /Luis/ })).toBeDisabled();
    expect(within(panel).getByText('Ya tiene esta cita')).toBeVisible();
    const consulta = api.fetch.mock.calls
      .map((c) => String(c[0]))
      .find((u) => u.includes('/disponibilidad'));
    expect(consulta).toContain(`servicioId=${SERVICIO}`);
    expect(consulta).toContain('fecha=2026-12-05');
    expect(consulta).toContain(`barberoId=${DIEGO}`);
  });

  it('reasigna con éxito: aviso, cierre y agenda actualizada', async () => {
    const { api, enrutador } = abrir(RUTA_REASIGNAR);
    conDisponibilidad(api);
    api.responder(`PATCH /citas/${CITA}/reasignar`, () => json({ datos: detalle() }));
    const panel = await screen.findByRole('dialog');
    const diego = await within(panel).findByRole('radio', { name: /Diego/ });
    await waitFor(() => expect(diego).toBeEnabled());
    fireEvent.click(diego);
    fireEvent.change(within(panel).getByLabelText('Motivo (opcional)'), {
      target: { value: 'Pidió cambio' },
    });
    const agendas = api.solicitudes(`GET /barberias/${ID}/agenda`).length;
    fireEvent.click(within(panel).getByRole('button', { name: 'Reasignar' }));
    await waitFor(() =>
      expect(api.solicitudes(`PATCH /citas/${CITA}/reasignar`)[0]?.cuerpo).toEqual({
        barberoId: DIEGO,
        motivo: 'Pidió cambio',
      }),
    );
    expect(await screen.findByText('Cita reasignada')).toBeInTheDocument();
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/agenda'));
    await waitFor(() =>
      expect(api.solicitudes(`GET /barberias/${ID}/agenda`).length).toBeGreaterThan(agendas),
    );
  });

  it.each([
    ['HORARIO_OCUPADO', 'Ese barbero ya tiene una cita o un bloqueo a esa hora. Elige otro.'],
    ['SERVICIO_NO_OFRECIDO', 'Ese barbero no ofrece este servicio.'],
  ])('error %s con texto claro y sin cerrar', async (codigo, texto) => {
    const { api, enrutador } = abrir(RUTA_REASIGNAR);
    conDisponibilidad(api);
    api.responder(`PATCH /citas/${CITA}/reasignar`, () => errorApi(codigo, 409));
    const panel = await screen.findByRole('dialog');
    const diego = await within(panel).findByRole('radio', { name: /Diego/ });
    await waitFor(() => expect(diego).toBeEnabled());
    fireEvent.click(diego);
    fireEvent.click(within(panel).getByRole('button', { name: 'Reasignar' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent(texto);
    expect(enrutador.state.location.pathname).toBe(`/agenda/citas/${CITA}/reasignar`);
  });

  it('sin elegir barbero pide elegir uno', async () => {
    const { api } = abrir(RUTA_REASIGNAR);
    conDisponibilidad(api);
    const panel = await screen.findByRole('dialog');
    fireEvent.click(await within(panel).findByRole('button', { name: 'Reasignar' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('Elige un barbero');
    expect(api.solicitudes(`PATCH /citas/${CITA}/reasignar`)).toHaveLength(0);
  });
});
