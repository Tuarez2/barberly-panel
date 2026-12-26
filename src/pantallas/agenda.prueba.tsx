// Agenda (AGE-01 a AGE-05, ADM-08, AGE-11, RN-38, D-157): Día, Semana y Lista en la zona de la barbería.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const LUIS = '6f1c2a40-0000-4000-8000-000000000511';
const DIEGO = '6f1c2a40-0000-4000-8000-000000000512';
const CITA = '6f1c2a40-0000-4000-8000-000000000901';
const CITA_TARDE = '6f1c2a40-0000-4000-8000-000000000902';
const FECHA = '2026-12-05';

const elementoPersonal = (
  n: number,
  nombre: string,
  estado: 'ACTIVO' | 'INVITADO',
  barberoId: string | null,
) => ({
  membresiaId: `6f1c2a40-0000-4000-8000-00000000070${n}`,
  rol: barberoId ? 'BARBERO' : 'PROPIETARIO',
  estado,
  usuario: { nombre, correo: `${nombre.toLowerCase()}@correo.com` },
  barbero: barberoId
    ? {
        id: barberoId,
        nombreVisible: nombre,
        urlFoto: null,
        puedeEditarHorario: false,
        servicios: [],
      }
    : null,
  citasFuturas: 0,
});

const personal = [
  elementoPersonal(1, 'Marco', 'ACTIVO', null),
  elementoPersonal(2, 'Luis', 'ACTIVO', LUIS),
  elementoPersonal(3, 'Diego', 'ACTIVO', DIEGO),
  elementoPersonal(4, 'Pedro', 'INVITADO', '6f1c2a40-0000-4000-8000-000000000513'),
];

function cita(
  id: string,
  iniciaEn: string,
  terminaEn: string,
  estado = 'CONFIRMADA',
  nombre = 'Carlos Mena',
) {
  return {
    id,
    estado,
    iniciaEn,
    terminaEn,
    pendienteDeCierre: false,
    cliente: { nombre, telefono: null },
    servicio: { id: '6f1c2a40-0000-4000-8000-000000000601', nombre: 'Degradado' },
    barbero: { id: LUIS, nombreVisible: 'Luis' },
  };
}

function barberoDia(
  barberoId: string,
  nombreVisible: string,
  fecha: string,
  opciones: {
    urlFoto?: string | null;
    jornada?: { inicio: string; fin: string } | null;
    pausas?: { inicio: string; fin: string }[];
    huecos?: { iniciaEn: string; terminaEn: string }[];
    motivo?: 'SIN_HORARIO' | 'NO_TRABAJA' | 'DIA_LIBRE' | 'LOCAL_CERRADO' | 'INACTIVO' | null;
  } = {},
) {
  const motivo = opciones.motivo ?? null;
  const jornada =
    opciones.jornada !== undefined
      ? opciones.jornada
      : motivo === null
        ? { inicio: '08:00', fin: '20:00' }
        : null;
  const huecos =
    opciones.huecos !== undefined
      ? opciones.huecos
      : jornada
        ? [
            {
              iniciaEn: `${fecha}T${jornada.inicio}:00-05:00`,
              terminaEn: `${fecha}T${jornada.fin}:00-05:00`,
            },
          ]
        : [];
  return {
    barberoId,
    nombreVisible,
    urlFoto: opciones.urlFoto ?? null,
    jornada,
    pausas: opciones.pausas ?? [],
    huecos,
    motivo,
  };
}

// 09:00 a 09:30 en Guayaquil (UTC-5).
const citaManana = {
  ...cita(CITA, '2026-12-05T14:00:00.000Z', '2026-12-05T14:30:00.000Z'),
  anticipo: null,
};
const bloqueoDiego = {
  id: '6f1c2a40-0000-4000-8000-000000000950',
  barberoId: DIEGO,
  iniciaEn: '2026-12-05T18:00:00.000Z', // 13:00
  terminaEn: '2026-12-05T19:00:00.000Z', // 14:00
  motivo: 'Almuerzo',
  estado: 'APROBADO' as const,
};

const dia = (
  fecha: string,
  citas: unknown[] = [],
  bloqueos: unknown[] = [],
  barberos?: unknown[],
) => ({
  fecha,
  totalCitas: citas.length,
  citas,
  bloqueos,
  huecos: null,
  jornada: null,
  completadas: null,
  ingresos: null,
  barberos: barberos ?? [barberoDia(LUIS, 'Luis', fecha), barberoDia(DIEGO, 'Diego', fecha)],
});

function abrir(
  ruta: string,
  agenda: () => Response | Promise<Response>,
  citas?: () => Response,
  horarios: { diaSemana: number; horaApertura: string; horaCierre: string }[] = [],
) {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
  );
  api.responder(`GET /barberias/${ID}/agenda`, agenda);
  if (citas) api.responder(`GET /barberias/${ID}/citas`, citas);
  return { api, ...renderizarPanel(ruta) };
}

const respuestaDia =
  (citas: unknown[] = [citaManana], bloqueos: unknown[] = [bloqueoDiego], barberos?: unknown[]) =>
  () =>
    json({
      datos: {
        desde: FECHA,
        hasta: FECHA,
        completadas: null,
        ingresos: null,
        dias: [dia(FECHA, citas, bloqueos, barberos)],
      },
    });

const urlsDe = (api: ReturnType<typeof abrir>['api'], ruta: string) =>
  api.fetch.mock.calls.map((c) => String(c[0])).filter((u) => u.includes(ruta));

const ahoraOriginal = Settings.now;
const zonaOriginal = Settings.defaultZone;

beforeEach(() => {
  localStorage.clear();
  Settings.now = () => Date.parse('2026-12-05T20:30:00Z'); // 15:30 del 5 en Guayaquil
});
afterEach(() => {
  Settings.now = ahoraOriginal;
  Settings.defaultZone = zonaOriginal;
  vi.unstubAllGlobals();
});

describe('Agenda, vista Día (AGE-01, AGE-02, AGE-11)', () => {
  it('una columna por barbero activo con sus citas y los bloqueos en gris', async () => {
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia());

    const tabla = await screen.findByTestId('agenda-dia');
    const columnas = within(tabla).getAllByRole('heading', { level: 2 });
    expect(columnas.map((c) => c.textContent)).toEqual(['Luis', 'Diego']);

    const columnaLuis = within(screen.getByTestId(`columna-${LUIS}`));
    const bloque = columnaLuis.getByRole('button', {
      name: /Cita de Carlos Mena.*de 09:00 a 09:30.*Confirmada/,
    });
    expect(bloque).toHaveAttribute('data-estado', 'CONFIRMADA');
    expect(bloque).toHaveClass('border-l-exito');
    expect(bloque).toHaveTextContent('Confirmada');
    expect(within(screen.getByTestId(`columna-${DIEGO}`)).getByTestId('bloqueo')).toHaveTextContent(
      'Bloqueado hasta las 14:00',
    );
    // Un espacio libre futuro incluye el ícono "+" visible al pasar o con foco de teclado (D-157).
    const huecoLibre = columnaLuis.getByRole('button', {
      name: 'Registrar cita con Luis a las 16:00',
    });
    expect(huecoLibre.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    expect(huecoLibre).toHaveClass('group');
    // Un espacio en el pasado o con cita no ofrece "+".
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 09:00' }),
    ).toBeNull();
    // La leyenda y los filtros ya no van sueltos: viven dentro del popover "Filtros".
    expect(screen.queryByRole('list', { name: 'Leyenda' })).toBeNull();
    fireEvent.click(screen.getByTestId('boton-filtros'));
    const leyenda = await screen.findByRole('list', { name: 'Leyenda' });
    expect(leyenda).toHaveTextContent('No vino');
    expect(leyenda).toHaveTextContent('Falta el anticipo');
  });

  it('el botón Filtros cuenta los filtros activos y abre barbero, estado y leyenda en un popover', async () => {
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia());
    await screen.findByTestId('agenda-dia');

    expect(screen.queryByTestId('contador-filtros')).toBeNull();
    fireEvent.click(screen.getByTestId('boton-filtros'));

    const panel = await screen.findByTestId('panel-filtros');
    fireEvent.click(within(panel).getByRole('button', { name: 'Luis' }));
    expect(await screen.findByTestId('contador-filtros')).toHaveTextContent('1');

    fireEvent.click(within(panel).getByRole('button', { name: 'Confirmada' }));
    expect(await screen.findByTestId('contador-filtros')).toHaveTextContent('2');

    fireEvent.click(within(panel).getByRole('button', { name: 'Limpiar filtros' }));
    await waitFor(() => expect(screen.queryByTestId('contador-filtros')).toBeNull());
  });

  it('empieza en la hora de apertura del horario general del día y se desplaza a la hora actual', async () => {
    const scrollTo = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
      configurable: true,
      writable: true,
      value: scrollTo,
    });
    try {
      // Jornadas 10:00-21:00; ahora = 15:30 -> rango empieza en 10:00 y "+" solo desde 15:30.
      abrir(
        `/agenda?vista=dia&fecha=${FECHA}`,
        respuestaDia(
          [],
          [],
          [
            barberoDia(LUIS, 'Luis', FECHA, { jornada: { inicio: '10:00', fin: '21:00' } }),
            barberoDia(DIEGO, 'Diego', FECHA, { jornada: { inicio: '10:00', fin: '21:00' } }),
          ],
        ),
        undefined,
        [{ diaSemana: 6, horaApertura: '10:00', horaCierre: '21:00' }],
      );
      await screen.findByTestId('agenda-dia');

      expect(screen.queryByText('08:00')).toBeNull();
      expect(screen.queryByText('09:00')).toBeNull();
      expect(screen.getByText('10:00')).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: 'Registrar cita con Luis a las 10:00' }),
      ).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Registrar cita con Luis a las 15:30' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Registrar cita con Luis a las 20:45' }),
      ).toBeInTheDocument();
      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: expect.any(Number) }));
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    }
  });

  it('la línea de ahora solo aparece si la fecha es hoy en la zona de la barbería', async () => {
    const { unmount } = abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia());
    const linea = await screen.findByTestId('linea-ahora');
    expect(linea).toHaveAccessibleName('Ahora, 15:30');
    unmount();

    abrir('/agenda?vista=dia&fecha=2026-12-04', () =>
      json({ datos: { desde: '2026-12-04', hasta: '2026-12-04', dias: [dia('2026-12-04')] } }),
    );
    await screen.findByTestId('agenda-dia');
    expect(screen.queryByTestId('linea-ahora')).toBeNull();
  });

  it('clic y Enter en un espacio libre llevan a Registrar cita con barbero, fecha y hora', async () => {
    const { enrutador } = abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia());
    const espacio = await screen.findByRole('button', {
      name: 'Registrar cita con Luis a las 16:15',
    });
    expect(espacio.tagName).toBe('BUTTON');

    const comprobarDestino = () => {
      const { pathname, search } = enrutador.state.location;
      expect(pathname).toBe('/agenda/citas/nueva');
      const params = new URLSearchParams(search);
      expect(params.get('barberoId')).toBe(LUIS);
      expect(params.get('fecha')).toBe(FECHA);
      expect(params.get('hora')).toBe('16:15');
    };

    fireEvent.click(espacio);
    await waitFor(comprobarDestino);

    await enrutador.navigate(`/agenda?vista=dia&fecha=${FECHA}`);
    const otra = await screen.findByRole('button', { name: 'Registrar cita con Luis a las 16:15' });
    otra.focus();
    expect(otra).toHaveFocus();
    // El navegador activa un botón enfocado con Enter: si nadie cancela la tecla, se produce el clic.
    if (fireEvent.keyDown(otra, { key: 'Enter' })) fireEvent.click(otra);
    await waitFor(comprobarDestino);
  });

  it('clic en una cita lleva a /agenda/citas/:id', async () => {
    const { enrutador } = abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia());
    fireEvent.click(await screen.findByRole('button', { name: /Cita de Carlos Mena/ }));
    await waitFor(() => expect(enrutador.state.location.pathname).toBe(`/agenda/citas/${CITA}`));
  });

  it('una cita a las 23:50 de la barbería con el navegador en Asia/Tokyo cae en el día correcto', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const tarde = cita(
      CITA_TARDE,
      '2026-12-06T04:50:00.000Z',
      '2026-12-06T05:20:00.000Z',
      'CONFIRMADA',
      'Ana Paz',
    );
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([tarde], []));

    const bloque = await screen.findByRole('button', { name: /Cita de Ana Paz/ });
    expect(bloque).toHaveAccessibleName(/de 23:50 a 00:20/);
    expect(
      within(screen.getByTestId(`columna-${LUIS}`)).getByRole('button', { name: /Ana Paz/ }),
    ).toBe(bloque);
    expect(screen.getByTestId('etiqueta-fecha')).toHaveTextContent('5 dic 2026');
    expect(bloque.textContent).not.toContain('13:50');
  });
});

describe('Agenda, vista Semana (AGE-03)', () => {
  it('muestra 7 días con las citas resumidas y la de las 23:50 en su día', async () => {
    Settings.defaultZone = 'Asia/Tokyo';
    const tarde = cita(
      CITA_TARDE,
      '2026-12-06T04:50:00.000Z',
      '2026-12-06T05:20:00.000Z',
      'CONFIRMADA',
      'Ana Paz',
    );
    const { api } = abrir(`/agenda?vista=semana&fecha=${FECHA}`, () =>
      json({
        datos: {
          desde: '2026-11-30',
          hasta: '2026-12-06',
          dias: [dia(FECHA, [citaManana, tarde])],
        },
      }),
    );

    const semana = await screen.findByTestId('agenda-semana');
    expect(within(semana).getAllByRole('listitem').length).toBeGreaterThanOrEqual(7);
    const sabado = within(screen.getByTestId(`dia-${FECHA}`));
    expect(sabado.getByRole('button', { name: /Ana Paz.*de 23:50 a 00:20/ })).toBeInTheDocument();
    expect(urlsDe(api, '/agenda')[0]).toContain('desde=2026-11-30');
    expect(urlsDe(api, '/agenda')[0]).toContain('hasta=2026-12-06');
  });
});

describe('Agenda, vista Lista (ADM-08)', () => {
  const lista = (datos: unknown[]) => () =>
    json({ datos, meta: { pagina: 1, limite: 20, total: datos.length } });

  it('busca con q solo desde 2 caracteres y con pausa', async () => {
    const { api } = abrir(
      `/agenda?vista=lista&fecha=${FECHA}`,
      respuestaDia(),
      lista([{ ...citaManana, precioReserva: '10.00' }]),
    );
    const buscador = await screen.findByRole('searchbox', { name: 'Buscar cliente' });
    await screen.findByRole('button', { name: /Cita de Carlos Mena/ });
    expect(urlsDe(api, '/citas')[0]).toContain('desde=2026-12-01');
    expect(urlsDe(api, '/citas')[0]).toContain('hasta=2026-12-31');

    fireEvent.change(buscador, { target: { value: 'A' } });
    await new Promise((r) => setTimeout(r, 500));
    expect(urlsDe(api, '/citas').some((u) => u.includes('q='))).toBe(false);

    fireEvent.change(buscador, { target: { value: 'Ana' } });
    await waitFor(() => expect(urlsDe(api, '/citas').some((u) => u.includes('q=Ana'))).toBe(true));
  });

  it('filtra por estado con el parámetro estado desde el popover Filtros', async () => {
    const { api } = abrir(`/agenda?vista=lista&fecha=${FECHA}`, respuestaDia(), lista([]));
    fireEvent.click(await screen.findByTestId('boton-filtros'));
    const panel = await screen.findByTestId('panel-filtros');
    fireEvent.click(within(panel).getByRole('button', { name: 'Completada' }));
    await waitFor(() =>
      expect(urlsDe(api, '/citas').some((u) => u.includes('estado=COMPLETADA'))).toBe(true),
    );
  });

  it('sin resultados muestra el estado vacío y el contenedor evita desborde horizontal', async () => {
    abrir(`/agenda?vista=lista&fecha=${FECHA}`, respuestaDia(), lista([]));
    expect(await screen.findByText('No hay citas con estos filtros')).toBeInTheDocument();
    const contenedor = screen.getByTestId('agenda-lista');
    expect(contenedor.className).toContain('min-w-0');
    expect(contenedor.className).toContain('grid-cols-[minmax(0,1fr)]');
  });
});

describe('Agenda, estados de carga, vacío y error', () => {
  it('muestra un esqueleto mientras carga', async () => {
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, () => new Promise<Response>(() => {}));
    expect(await screen.findByRole('status', { name: 'Cargando agenda' })).toBeInTheDocument();
    expect(screen.queryByTestId('agenda-dia')).toBeNull();
  });

  it('un día sin citas lo dice en cada columna y deja los espacios libres futuros', async () => {
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([], []));
    expect(await screen.findAllByText('Sin citas')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: 'Registrar cita con Diego a las 16:00' }),
    ).toBeInTheDocument();
  });

  it('error con reintento: Reintentar vuelve a pedir la agenda', async () => {
    const { api } = abrir(`/agenda?vista=dia&fecha=${FECHA}`, () => errorApi('ERROR_INTERNO', 500));
    expect(await screen.findByText('No pudimos cargar la agenda.')).toBeInTheDocument();

    api.responder(`GET /barberias/${ID}/agenda`, respuestaDia());
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByTestId('agenda-dia')).toBeInTheDocument();
  });
});

describe('Agenda, cabecera y URL', () => {
  it('la flecha y Hoy cambian la fecha en la URL; Nueva cita está en la cabecera', async () => {
    const { enrutador } = abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia());
    await screen.findByTestId('agenda-dia');
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() =>
      expect(new URLSearchParams(enrutador.state.location.search).get('fecha')).toBe('2026-12-06'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hoy' }));
    await waitFor(() =>
      expect(new URLSearchParams(enrutador.state.location.search).get('fecha')).toBe(FECHA),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Nueva cita' }));
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/agenda/citas/nueva'));
  });

  it('E4B.N (T8.55): sin barberos activos mantiene un solo botón primario en Agenda', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 50, total: 0 } }),
    );
    api.responder(`GET /barberias/${ID}/agenda`, respuestaDia([], [], []));
    renderizarPanel(`/agenda?vista=dia&fecha=${FECHA}`);

    await screen.findByRole('button', { name: 'Invitar barbero' });
    const primarios = document.querySelectorAll('[data-slot="button"][data-variant="default"]');
    expect(primarios).toHaveLength(1);
    expect(primarios[0]).toHaveTextContent('Nueva cita');
  });

  it('D-155: Día, Semana y Lista viven en pestañas del encabezado, conservan filtros, soportan historial y se ven antes de cargar', async () => {
    const { enrutador, unmount } = abrir(
      `/agenda?vista=dia&fecha=${FECHA}&barbero=${LUIS}&estado=CONFIRMADA`,
      () => new Promise<Response>(() => {}),
    );

    // Las pestañas se muestran de inmediato sin esperar los datos de la barbería.
    const navPestanas = await screen.findByRole('navigation', { name: 'Pestañas de Agenda' });
    expect(within(navPestanas).getByRole('link', { name: 'Día' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const enlaceSemana = within(navPestanas).getByRole('link', { name: 'Semana' });
    expect(enlaceSemana).toHaveAttribute(
      'href',
      `/agenda?vista=semana&fecha=${FECHA}&barbero=${LUIS}&estado=CONFIRMADA`,
    );

    fireEvent.click(enlaceSemana);
    await waitFor(() =>
      expect(new URLSearchParams(enrutador.state.location.search).get('vista')).toBe('semana'),
    );
    expect(new URLSearchParams(enrutador.state.location.search).get('fecha')).toBe(FECHA);
    expect(new URLSearchParams(enrutador.state.location.search).get('barbero')).toBe(LUIS);
    expect(new URLSearchParams(enrutador.state.location.search).get('estado')).toBe('CONFIRMADA');
    expect(within(navPestanas).getByRole('link', { name: 'Semana' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    fireEvent.click(within(navPestanas).getByRole('link', { name: 'Lista' }));
    await waitFor(() =>
      expect(new URLSearchParams(enrutador.state.location.search).get('vista')).toBe('lista'),
    );

    // Atrás y adelante del navegador funcionan entre vistas.
    await enrutador.navigate(-1);
    await waitFor(() =>
      expect(new URLSearchParams(enrutador.state.location.search).get('vista')).toBe('semana'),
    );
    await enrutador.navigate(1);
    await waitFor(() =>
      expect(new URLSearchParams(enrutador.state.location.search).get('vista')).toBe('lista'),
    );
    unmount();

    // Sin vista o con vista inválida queda activa Día.
    abrir('/agenda?vista=otra', () => new Promise<Response>(() => {}));
    const navInvalida = await screen.findByRole('navigation', { name: 'Pestañas de Agenda' });
    expect(within(navInvalida).getByRole('link', { name: 'Día' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('D-155: el panel lateral de cita (/agenda/citas/:id) mantiene las pestañas detrás', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
    );
    api.responder(`GET /barberias/${ID}/agenda`, respuestaDia());
    api.responder(`GET /citas/${CITA}`, () => json({ datos: citaManana }));
    renderizarPanel(`/agenda/citas/${CITA}?vista=dia&fecha=${FECHA}`);

    await screen.findByRole('dialog');
    const navPestanas = screen.getByRole('navigation', {
      name: 'Pestañas de Agenda',
      hidden: true,
    });
    expect(within(navPestanas).getByRole('link', { name: 'Día', hidden: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('D-156: refresco cada 30 s en Agenda no reconsulta el detalle de cita abierto y conserva datos ante fallo de red o 500', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const api = conSesionGuardada(propietario);
      api.responder(`GET /barberias/${ID}`, () =>
        json({
          datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] },
        }),
      );
      api.responder(`GET /barberias/${ID}/personal`, () =>
        json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
      );
      api.responder(`GET /barberias/${ID}/agenda`, respuestaDia(), () =>
        json({ error: { codigo: 'INTERNO' } }, 500),
      );
      api.responder(`GET /citas/${CITA}`, () => json({ datos: citaManana }));
      renderizarPanel(`/agenda/citas/${CITA}?vista=dia&fecha=${FECHA}`);

      await screen.findByRole('dialog');
      expect(api.solicitudes(`GET /barberias/${ID}/agenda`)).toHaveLength(1);
      expect(api.solicitudes(`GET /citas/${CITA}`)).toHaveLength(1);

      await vi.advanceTimersByTimeAsync(30_000);
      await waitFor(() => expect(api.solicitudes(`GET /barberias/${ID}/agenda`)).toHaveLength(2));
      // Nunca invalida ['citas', id] durante el refresco automático.
      expect(api.solicitudes(`GET /citas/${CITA}`)).toHaveLength(1);
      // Con 500 conserva la agenda y muestra el aviso de servidor.
      expect(await screen.findByTestId('aviso-actualizacion-fallida')).toHaveTextContent(
        /No pudimos actualizar · datos de las/,
      );
      expect(screen.getByTestId('agenda-dia')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    { vista: 'dia', query: 'vista=dia', testIdVista: 'agenda-dia', etiqueta: '5 dic 2026' },
    {
      vista: 'semana',
      query: 'vista=semana',
      testIdVista: 'agenda-semana',
      etiqueta: '30 nov – 6 dic 2026',
    },
    {
      vista: 'lista',
      query: 'vista=lista',
      testIdVista: 'agenda-lista',
      etiqueta: 'diciembre 2026',
    },
    {
      vista: 'dia (fecha inválida)',
      query: 'vista=dia&fecha=invalida',
      testIdVista: 'agenda-dia',
      etiqueta: '5 dic 2026',
    },
    {
      vista: 'semana (fecha inexistente)',
      query: 'vista=semana&fecha=2026-02-30',
      testIdVista: 'agenda-semana',
      etiqueta: '30 nov – 6 dic 2026',
    },
    {
      vista: 'lista (fecha inválida)',
      query: 'vista=lista&fecha=no-es-fecha',
      testIdVista: 'agenda-lista',
      etiqueta: 'diciembre 2026',
    },
  ])(
    'D-156: $vista sin fecha válida no falla mientras carga la barbería y muestra NavegacionFecha al resolver',
    async ({ query, testIdVista, etiqueta }) => {
      let resolverBarberia: (r: Response) => void = () => undefined;
      const api = conSesionGuardada(propietario);
      api.responder(
        `GET /barberias/${ID}`,
        () =>
          new Promise<Response>((resolve) => {
            resolverBarberia = resolve;
          }),
      );
      api.responder(`GET /barberias/${ID}/personal`, () =>
        json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
      );
      api.responder(`GET /barberias/${ID}/agenda`, () =>
        json({
          datos: {
            desde: '2026-11-30',
            hasta: '2026-12-06',
            dias: [dia(FECHA, [citaManana])],
          },
        }),
      );
      api.responder(`GET /barberias/${ID}/citas`, () =>
        json({ datos: [], meta: { pagina: 1, limite: 20, total: 0 } }),
      );

      renderizarPanel(`/agenda?${query}`);

      // Antes de cargar la zona horaria: no falla, reserva el hueco con el esqueleto y no monta NavegacionFecha.
      expect(await screen.findByTestId('esqueleto-navegacion-fecha')).toBeInTheDocument();
      expect(screen.queryByTestId('etiqueta-fecha')).not.toBeInTheDocument();
      expect(screen.queryByTestId('pantalla-error-ruta')).not.toBeInTheDocument();

      // Al cargar la barbería: aparece la navegación con la fecha de hoy y renderiza la vista.
      resolverBarberia(
        json({
          datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] },
        }),
      );
      expect(await screen.findByTestId('etiqueta-fecha')).toHaveTextContent(etiqueta);
      expect(screen.queryByTestId('esqueleto-navegacion-fecha')).not.toBeInTheDocument();
      expect(await screen.findByTestId(testIdVista)).toBeInTheDocument();
    },
  );
});

describe('D-157 (T10.365–T10.367): Agenda del día clara', () => {
  const CITA_15 = '6f1c2a40-0000-4000-8000-000000000911';
  const CITA_20 = '6f1c2a40-0000-4000-8000-000000000912';
  const CITA_30 = '6f1c2a40-0000-4000-8000-000000000913';
  const CITA_60 = '6f1c2a40-0000-4000-8000-000000000914';
  const CITA_COMPLETADA = '6f1c2a40-0000-4000-8000-000000000915';
  const CITA_AUSENTE = '6f1c2a40-0000-4000-8000-000000000916';
  const CITA_CANCELADA = '6f1c2a40-0000-4000-8000-000000000917';
  const INACTIVO = '6f1c2a40-0000-4000-8000-000000000599';

  it('tarjetas de 15, 20, 30 y 60 min, nombre muy largo, los 5 estados D-120, Por cerrar en línea 3, marcas y accesibilidad', async () => {
    const baseMs = Date.parse('2026-12-05T20:30:00Z'); // 15:30 local
    vi.spyOn(Date, 'now').mockReturnValue(baseMs);
    const nombreLargo = 'Sebastián Alejandro Montenegro Villavicencio';

    const citasPrueba = [
      // 15 min (09:00-09:15), PENDIENTE vigente (25 min)
      {
        ...cita(
          CITA_15,
          '2026-12-05T14:00:00.000Z',
          '2026-12-05T14:15:00.000Z',
          'PENDIENTE',
          'Pepe',
        ),
        anticipo: {
          estado: 'PENDIENTE',
          monto: '5.00',
          venceEn: new Date(baseMs + 25 * 60_000).toISOString(),
        },
        marcaCliente: 'PRIMERA_VISITA',
      },
      // 20 min (09:30-09:50), COMPLETADA (neutra)
      {
        ...cita(
          CITA_20,
          '2026-12-05T14:30:00.000Z',
          '2026-12-05T14:50:00.000Z',
          'COMPLETADA',
          'Raúl',
        ),
        anticipo: null,
        marcaCliente: 'FRECUENTE',
      },
      // 30 min (10:00-10:30), CONFIRMADA + Anticipo pagado + Por cerrar + nombre muy largo + AUSENCIAS
      {
        ...cita(
          CITA_30,
          '2026-12-05T15:00:00.000Z',
          '2026-12-05T15:30:00.000Z',
          'CONFIRMADA',
          nombreLargo,
        ),
        pendienteDeCierre: true,
        anticipo: { estado: 'PAGADO', monto: '5.00', venceEn: null },
        marcaCliente: 'AUSENCIAS',
      },
      // 60 min (11:00-12:00), AUSENTE ("No vino", neutra) + VOLVIO (escribe texto por ser tarjeta alta)
      {
        ...cita(
          CITA_60,
          '2026-12-05T16:00:00.000Z',
          '2026-12-05T17:00:00.000Z',
          'AUSENTE',
          'Andrés Silva',
        ),
        anticipo: null,
        marcaCliente: 'VOLVIO',
      },
      // 30 min (13:00-13:30), PENDIENTE vigente (25 min) en 30 min -> muestra texto "Falta el anticipo · 25 min"
      {
        ...cita(
          CITA_COMPLETADA,
          '2026-12-05T18:00:00.000Z',
          '2026-12-05T18:30:00.000Z',
          'PENDIENTE',
          'Mateo Cruz',
        ),
        anticipo: {
          estado: 'PENDIENTE',
          monto: '5.00',
          venceEn: new Date(baseMs + 25 * 60_000).toISOString(),
        },
        marcaCliente: null,
      },
      // 30 min (14:00-14:30), CANCELADA (roja)
      {
        ...cita(
          CITA_CANCELADA,
          '2026-12-05T19:00:00.000Z',
          '2026-12-05T19:30:00.000Z',
          'CANCELADA',
          'Hugo Cancelado',
        ),
        anticipo: null,
        marcaCliente: null,
      },
    ];

    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia(citasPrueba, []));
    await screen.findByTestId('agenda-dia');

    // 15 min: 1 línea con hora, nombre e ícono de estado; NO muestra "Primera visita".
    const btn15 = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_15}"]`)!;
    expect(btn15).toHaveStyle({ height: '36px' });
    expect(btn15).toHaveTextContent('09:00');
    expect(btn15).toHaveTextContent('Pepe');
    expect(btn15).toHaveAccessibleName(/Pepe.*de 09:00 a 09:15.*Falta el anticipo · 25 min/);
    expect(screen.queryByText('Primera visita')).toBeNull();
    expect(screen.queryByText('Frecuente')).toBeNull();

    // 20 min: 48 px, nombre y hora + ícono de estado (COMPLETADA neutra).
    const btn20 = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_20}"]`)!;
    expect(btn20).toHaveStyle({ height: '48px' });
    expect(btn20).toHaveTextContent('Raúl');
    expect(btn20).toHaveTextContent('09:30–09:50');
    expect(btn20).toHaveClass('border-l-borde-secundario');

    // 30 min: 72 px, nombre muy largo truncado con title completo, 3 líneas (Por cerrar en línea 3).
    const btn30 = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_30}"]`)!;
    expect(btn30).toHaveStyle({ height: '72px' });
    expect(btn30).toHaveClass('@container', 'bg-superficie', 'px-1.5', 'justify-center');
    expect(btn30).toHaveAttribute('title', expect.stringContaining(nombreLargo));
    expect(btn30).toHaveTextContent('10:00–10:30 · Degradado');
    expect(within(btn30).getByTestId('estado-largo')).toHaveTextContent(
      'Confirmada · Anticipo pagado · Por cerrar',
    );
    expect(within(btn30).getByTestId('estado-corto')).toHaveTextContent('Confirmada · Por cerrar');
    expect(within(btn30).getByTestId('icono-anticipo-pagado')).toBeInTheDocument();
    expect(within(btn30).getByTestId('marca-dia-ausencias')).toHaveAttribute(
      'title',
      'Suele faltar',
    );
    expect(btn30).toHaveAccessibleName(
      new RegExp(
        `${nombreLargo}.*Degradado con Luis.*de 10:00 a 10:30.*Confirmada, Anticipo pagado, Por cerrar, Suele faltar`,
      ),
    );

    // 60 min: 144 px, arriba-alineada (justify-start), No vino neutra + texto visible de VOLVIO.
    const btn60 = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_60}"]`)!;
    expect(btn60).toHaveStyle({ height: '144px' });
    expect(btn60).toHaveClass('border-l-borde-secundario', 'justify-start', 'bg-superficie');
    expect(within(btn60).getByTestId('estado-tarjeta-dia')).toHaveTextContent('No vino');
    expect(within(btn60).getByTestId('marca-dia-volvio')).toHaveTextContent(
      'Volvió después de tiempo',
    );

    // 30 min PENDIENTE vigente: texto largo y corto según ancho de tarjeta, title y aria-label completos una vez.
    const btnPend = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_COMPLETADA}"]`)!;
    expect(btnPend).toHaveClass('border-l-aviso', '@container', 'bg-superficie');
    expect(within(btnPend).getByTestId('estado-largo')).toHaveTextContent(
      'Falta el anticipo · 25 min',
    );
    expect(within(btnPend).getByTestId('estado-corto')).toHaveTextContent('Anticipo 25 min');
    expect(btnPend.getAttribute('title')).toContain('Falta el anticipo · 25 min');
    expect(btnPend.getAttribute('title')?.match(/Falta el anticipo · 25 min/g)).toHaveLength(1);
    expect(btnPend.getAttribute('aria-label')).toContain('Falta el anticipo · 25 min');
    expect(btnPend.getAttribute('aria-label')?.match(/Falta el anticipo · 25 min/g)).toHaveLength(
      1,
    );

    // Cancelada visible al filtrar por Cancelada: borde rojo y texto Cancelada.
    fireEvent.click(screen.getByTestId('boton-filtros'));
    const panel = await screen.findByTestId('panel-filtros');
    fireEvent.click(within(panel).getByRole('button', { name: 'Cancelada' }));
    const btnCanc = await waitFor(() => {
      const el = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_CANCELADA}"]`);
      expect(el).not.toBeNull();
      return el!;
    });
    expect(btnCanc).toHaveClass('border-l-error');
    expect(within(btnCanc).getByTestId('estado-tarjeta-dia')).toHaveTextContent('Cancelada');
    expect(CITA_AUSENTE).toBeTruthy();
  });

  it('ajuste 1: anticipo vigente -> vence en pantalla con 1 sola recarga -> recarga devuelve PENDIENTE con null y no repite peticiones', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const baseMs = Date.parse('2026-12-05T15:00:00.000Z'); // 10:00 local
      vi.setSystemTime(baseMs);
      Settings.now = () => Date.now();

      const citaVigente = {
        ...cita(
          CITA_15,
          '2026-12-05T16:00:00.000Z',
          '2026-12-05T16:30:00.000Z',
          'PENDIENTE',
          'Carlos Plazo',
        ),
        anticipo: {
          estado: 'PENDIENTE',
          monto: '5.00',
          venceEn: new Date(baseMs + 15_000).toISOString(), // 15 s -> "Falta el anticipo · 1 min"
        },
      };
      // Tras la recarga, el servidor devuelve la cita aún PENDIENTE pero con anticipo: null.
      const citaYaVencida = {
        ...citaVigente,
        anticipo: null,
      };

      const api = conSesionGuardada(propietario);
      api.responder(`GET /barberias/${ID}`, () =>
        json({
          datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] },
        }),
      );
      api.responder(`GET /barberias/${ID}/personal`, () =>
        json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
      );
      api.responder(
        `GET /barberias/${ID}/agenda`,
        () =>
          json({ datos: { desde: FECHA, hasta: FECHA, dias: [dia(FECHA, [citaVigente], [])] } }),
        () =>
          json({ datos: { desde: FECHA, hasta: FECHA, dias: [dia(FECHA, [citaYaVencida], [])] } }),
      );

      renderizarPanel(`/agenda?vista=dia&fecha=${FECHA}`);

      // Momento 1: vigente -> "Falta el anticipo · 1 min".
      expect(await screen.findByText('Falta el anticipo · 1 min')).toBeInTheDocument();
      expect(api.solicitudes(`GET /barberias/${ID}/agenda`)).toHaveLength(1);

      // Momento 2: vence en pantalla (a los 20 s, antes del refresco de 30 s) -> "Anticipo vencido"
      // y dispara exactamente UNA recarga.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(20_000);
      });
      expect(await screen.findByText('Anticipo vencido')).toBeInTheDocument();
      expect(screen.queryByText(/Falta el anticipo/)).toBeNull();
      await waitFor(() => expect(api.solicitudes(`GET /barberias/${ID}/agenda`)).toHaveLength(2));

      // Momento 3: la recarga devolvió PENDIENTE con anticipo: null -> sigue diciendo "Anticipo vencido"
      // y NO vuelve a pedir datos por el vencimiento (t = 28 s, antes del refresco periódico de 30 s).
      await act(async () => {
        await vi.advanceTimersByTimeAsync(8_000);
      });
      expect(screen.getByText('Anticipo vencido')).toBeInTheDocument();
      expect(screen.queryByText(/Falta el anticipo/)).toBeNull();
      expect(api.solicitudes(`GET /barberias/${ID}/agenda`)).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ajuste 4: "+" solo si el bloque completo de 15 min cabe en un hueco >= ahora; ausente en pasado, pausa, bloqueo, fuera de jornada y fechas pasadas', async () => {
    Settings.now = () => Date.parse('2026-12-05T20:10:00Z'); // 15:10 local
    const bloqueoPendiente = {
      id: '6f1c2a40-0000-4000-8000-000000000951',
      barberoId: LUIS,
      iniciaEn: '2026-12-05T21:00:00.000Z', // 16:00
      terminaEn: '2026-12-05T22:00:00.000Z', // 17:00
      motivo: 'Médico',
      estado: 'PENDIENTE' as const,
    };
    const luisConHuecoParcial = barberoDia(LUIS, 'Luis', FECHA, {
      jornada: { inicio: '09:00', fin: '18:00' },
      pausas: [{ inicio: '13:00', fin: '14:00' }],
      // Hueco de 15:20 a 16:00 -> ofrece 15:30 y 15:45, NO 15:15.
      huecos: [
        { iniciaEn: '2026-12-05T14:00:00.000Z', terminaEn: '2026-12-05T18:00:00.000Z' }, // pasado 09:00-13:00
        { iniciaEn: '2026-12-05T20:20:00.000Z', terminaEn: '2026-12-05T21:00:00.000Z' }, // 15:20-16:00
      ],
    });
    const { unmount } = abrir(
      `/agenda?vista=dia&fecha=${FECHA}`,
      respuestaDia([], [bloqueoPendiente], [luisConHuecoParcial]),
    );
    await screen.findByTestId('agenda-dia');

    // Pausa marcada "Pausa" y bloqueo PENDIENTE marcado "Por aprobar".
    expect(screen.getByTestId('pausa-barbero')).toHaveTextContent('Pausa');
    expect(screen.getByTestId('bloqueo-por-aprobar')).toHaveTextContent('Por aprobar');

    // Hueco 15:20-16:00: ofrece 15:30 y 15:45, NO 15:15, NO 15:00 (pasado), NO 13:00 (pausa), NO 16:00 (bloqueo).
    expect(
      screen.getByRole('button', { name: 'Registrar cita con Luis a las 15:30' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Registrar cita con Luis a las 15:45' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 15:15' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 15:00' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 13:00' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 16:00' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 08:00' }),
    ).toBeNull();
    unmount();

    // Fecha pasada: 0 botones "+".
    abrir('/agenda?vista=dia&fecha=2026-12-04', () =>
      json({
        datos: {
          desde: '2026-12-04',
          hasta: '2026-12-04',
          dias: [dia('2026-12-04', [], [])],
        },
      }),
    );
    await screen.findByTestId('agenda-dia');
    expect(screen.queryAllByRole('button', { name: /^Registrar cita con/ })).toHaveLength(0);
  });

  it('un bloqueo de día libre no estira el rango, cabeceras muestran motivos e INACTIVO con citas se ve aunque no haya activos', async () => {
    const bloqueoDiaLibre = {
      id: '6f1c2a40-0000-4000-8000-000000000952',
      barberoId: DIEGO,
      iniciaEn: '2026-12-05T05:00:00.000Z', // 00:00 local
      terminaEn: '2026-12-06T05:00:00.000Z', // 24:00 local
      motivo: 'Vacaciones',
      estado: 'APROBADO' as const,
    };
    const citaInactivo = {
      ...cita(CITA_15, '2026-12-05T15:00:00.000Z', '2026-12-05T15:30:00.000Z'),
      barbero: { id: INACTIVO, nombreVisible: 'Héctor' },
      anticipo: null,
    };
    const barberosMix = [
      barberoDia(LUIS, 'Luis', FECHA, { jornada: { inicio: '09:00', fin: '18:00' } }),
      barberoDia(DIEGO, 'Diego', FECHA, { motivo: 'DIA_LIBRE' }),
      barberoDia('6f1c2a40-0000-4000-8000-000000000514', 'Marco', FECHA, { motivo: 'NO_TRABAJA' }),
      barberoDia('6f1c2a40-0000-4000-8000-000000000515', 'Sofía', FECHA, { motivo: 'SIN_HORARIO' }),
      barberoDia(INACTIVO, 'Héctor', FECHA, { motivo: 'INACTIVO' }),
    ];

    const { unmount } = abrir(
      `/agenda?vista=dia&fecha=${FECHA}`,
      respuestaDia([citaInactivo], [bloqueoDiaLibre], barberosMix),
    );
    await screen.findByTestId('agenda-dia');

    // El bloqueo 00:00-24:00 NO estira el rango vertical fuera de 09:00-18:00 (etiquetas 09:00..17:00).
    expect(screen.queryByText('00:00')).toBeNull();
    expect(screen.queryByText('23:00')).toBeNull();
    expect(screen.getByText('09:00')).toBeInTheDocument();
    expect(screen.getByText('17:00')).toBeInTheDocument();
    expect(screen.queryByText('18:00')).toBeNull();

    // Motivos en cabecera.
    expect(screen.getByText('Día libre')).toBeInTheDocument();
    expect(screen.getByText('Hoy no trabaja')).toBeInTheDocument();
    expect(screen.getByText('Sin horario')).toBeInTheDocument();
    expect(screen.getByText('Ya no atiende')).toBeInTheDocument();
    unmount();

    // Ajuste 8: sin barberos activos en personal, pero la API trae un INACTIVO con cita -> se ve su columna (NO "Invitar barbero").
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 50, total: 0 } }),
    );
    api.responder(
      `GET /barberias/${ID}/agenda`,
      respuestaDia(
        [citaInactivo],
        [],
        [barberoDia(INACTIVO, 'Héctor', FECHA, { motivo: 'INACTIVO' })],
      ),
    );
    renderizarPanel(`/agenda?vista=dia&fecha=${FECHA}`);
    expect(await screen.findByTestId(`columna-${INACTIVO}`)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Invitar barbero' })).toBeNull();
  });

  it('local cerrado sin citas muestra estado vacío en lugar de columnas vacías', async () => {
    const cerrados = [
      barberoDia(LUIS, 'Luis', FECHA, { motivo: 'LOCAL_CERRADO' }),
      barberoDia(DIEGO, 'Diego', FECHA, { motivo: 'LOCAL_CERRADO' }),
    ];
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([], [], cerrados));
    expect(await screen.findByTestId('agenda-local-cerrado')).toHaveTextContent(
      'Hoy el local está cerrado',
    );
    expect(screen.queryByTestId('agenda-dia')).toBeNull();
  });

  it('línea de ahora muestra hora detrás de tarjetas, refresco no pierde scroll ni foco, resalta cita nueva y quitar filtro no resalta', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const citaNueva = {
        ...cita(
          CITA_20,
          '2026-12-05T17:00:00.000Z',
          '2026-12-05T17:30:00.000Z',
          'CONFIRMADA',
          'Cliente Recién Llegado',
        ),
        anticipo: null,
      };
      const citaOcultaPorFiltro = {
        ...cita(
          CITA_30,
          '2026-12-05T18:00:00.000Z',
          '2026-12-05T18:30:00.000Z',
          'COMPLETADA',
          'Cliente Completado',
        ),
        anticipo: null,
      };
      const api = conSesionGuardada(propietario);
      api.responder(`GET /barberias/${ID}`, () =>
        json({
          datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] },
        }),
      );
      api.responder(`GET /barberias/${ID}/personal`, () =>
        json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
      );
      api.responder(
        `GET /barberias/${ID}/agenda`,
        respuestaDia([citaManana, citaOcultaPorFiltro], []),
        respuestaDia([citaManana, citaOcultaPorFiltro, citaNueva], []),
      );

      renderizarPanel(`/agenda?vista=dia&fecha=${FECHA}&estado=CONFIRMADA`);
      const contenedor = await screen.findByTestId('agenda-dia');

      // Etiqueta de hora en la línea de ahora y línea detrás de las tarjetas (z-[6] < z-10).
      expect(screen.getByTestId('hora-linea-ahora')).toHaveTextContent('15:30');
      expect(screen.getByTestId('linea-ahora').className).toContain('z-[6]');

      // Ajuste 8: quitar el filtro para mostrar citaOcultaPorFiltro NO la resalta.
      fireEvent.click(screen.getByTestId('boton-filtros'));
      const panel = await screen.findByTestId('panel-filtros');
      fireEvent.click(within(panel).getByRole('button', { name: 'Limpiar filtros' }));
      const elCompletada = await screen.findByRole('button', { name: /Cliente Completado/ });
      expect(elCompletada).not.toHaveAttribute('data-nueva', 'true');

      // Fijamos scrollTop y foco en una cita antes del refresco de 30 s.
      contenedor.scrollTop = 180;
      const botonCita = screen.getByRole('button', { name: /Carlos Mena/ });
      botonCita.focus();
      expect(document.activeElement).toBe(botonCita);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(30_000);
      });
      const elNueva = await screen.findByRole('button', { name: /Cliente Recién Llegado/ });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10);
      });
      expect(elNueva).toHaveAttribute('data-nueva', 'true');
      expect(contenedor.scrollTop).toBe(180);
      expect(document.activeElement).toBe(botonCita);
    } finally {
      vi.useRealTimers();
    }
  });

  it('ajuste 6: Semana y Lista usan los textos nuevos (Falta el anticipo, No vino) y en Semana la insignia envuelve sin desbordar', async () => {
    const citaPend = {
      ...cita(
        CITA_15,
        '2026-12-05T14:00:00.000Z',
        '2026-12-05T14:30:00.000Z',
        'PENDIENTE',
        'Luis Pend',
      ),
      precioReserva: '10.00',
    };
    const citaNoVino = {
      ...cita(
        CITA_20,
        '2026-12-05T15:00:00.000Z',
        '2026-12-05T15:30:00.000Z',
        'AUSENTE',
        'Ana Aus',
      ),
      precioReserva: '10.00',
    };
    const { unmount } = abrir(`/agenda?vista=semana&fecha=${FECHA}`, () =>
      json({
        datos: {
          desde: '2026-11-30',
          hasta: '2026-12-06',
          dias: [dia(FECHA, [citaPend, citaNoVino])],
        },
      }),
    );

    const insigniaPend = await screen.findByText('Falta el anticipo');
    const claseInsignia = insigniaPend.closest('span.rounded-total')?.className ?? '';
    expect(claseInsignia).toContain('whitespace-normal');
    expect(claseInsignia).toContain('text-xs');
    expect(claseInsignia).toContain('px-1.5');
    expect(claseInsignia).not.toContain('texto-chico');
    expect(screen.getByText('No vino')).toBeInTheDocument();
    unmount();

    abrir(`/agenda?vista=lista&fecha=${FECHA}`, respuestaDia(), () =>
      json({ datos: [citaPend, citaNoVino], meta: { pagina: 1, limite: 20, total: 2 } }),
    );
    expect(await screen.findByText('Falta el anticipo')).toBeInTheDocument();
    expect(screen.getByText('No vino')).toBeInTheDocument();
  });

  it('retoque D-157: grilla mide todas las columnas (60 + 136 * barberos), tarjeta de 45 min va arriba y vencido muestra largo/corto', async () => {
    const seisBarberos = Array.from({ length: 6 }, (_, i) =>
      barberoDia(
        i === 0 ? LUIS : `6f1c2a40-0000-4000-8000-00000000052${i}`,
        `Barbero ${i + 1}`,
        FECHA,
      ),
    );
    const cita45Vencida = {
      ...cita(
        CITA_30,
        '2026-12-05T15:00:00.000Z',
        '2026-12-05T15:45:00.000Z',
        'PENDIENTE',
        'Mateo Vencido',
      ),
      anticipo: null,
    };

    const { unmount } = abrir(
      `/agenda?vista=dia&fecha=${FECHA}`,
      respuestaDia([cita45Vencida], [], seisBarberos),
    );
    const grilla6 = await screen.findByTestId('grilla-agenda-dia');
    expect(grilla6).toHaveClass('w-full');
    expect(grilla6).toHaveStyle({ minWidth: `${60 + 6 * 136}px` });

    const btn45 = document.querySelector<HTMLElement>(`[data-cita-id="${CITA_30}"]`)!;
    expect(btn45).toHaveClass('justify-start', 'bg-superficie', '@container');
    expect(within(btn45).getByTestId('estado-largo')).toHaveTextContent('Anticipo vencido');
    expect(within(btn45).getByTestId('estado-corto')).toHaveTextContent('Vencido');
    expect(btn45.getAttribute('title')).toContain('Anticipo vencido');
    expect(btn45.getAttribute('title')?.match(/Anticipo vencido/g)).toHaveLength(1);
    expect(btn45.getAttribute('aria-label')).toContain('Anticipo vencido');
    expect(btn45.getAttribute('aria-label')?.match(/Anticipo vencido/g)).toHaveLength(1);
    unmount();

    const diezBarberos = Array.from({ length: 10 }, (_, i) =>
      barberoDia(`6f1c2a40-0000-4000-8000-00000000053${i}`, `Barbero ${i + 1}`, FECHA),
    );
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([], [], diezBarberos));
    const grilla10 = await screen.findByTestId('grilla-agenda-dia');
    expect(grilla10).toHaveStyle({ minWidth: `${60 + 10 * 136}px` });
  });

  it('retoque D-157: filtrar por barbero que no está ese día muestra estado vacío y «Ver todos los barberos» conserva la fecha', async () => {
    const fechaOtra = '2026-12-06';
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
    );
    api.responder(`GET /barberias/${ID}/agenda`, () =>
      json({
        datos: {
          desde: fechaOtra,
          hasta: fechaOtra,
          completadas: null,
          ingresos: null,
          dias: [
            dia(
              fechaOtra,
              [],
              [],
              [barberoDia(LUIS, 'Luis', fechaOtra), barberoDia(DIEGO, 'Diego', fechaOtra)],
            ),
          ],
        },
      }),
    );

    renderizarPanel(`/agenda?vista=dia&fecha=${fechaOtra}&barbero=${INACTIVO}`);
    const vacio = await screen.findByTestId('agenda-barbero-sin-dia');
    expect(vacio).toHaveTextContent('Este barbero no tiene agenda este día');
    expect(screen.queryByTestId('agenda-dia')).toBeNull();

    fireEvent.click(within(vacio).getByRole('button', { name: 'Ver todos los barberos' }));
    expect(await screen.findByTestId('agenda-dia')).toBeInTheDocument();
    expect(screen.queryByTestId('agenda-barbero-sin-dia')).toBeNull();
    expect(screen.getByTestId('etiqueta-fecha')).toHaveTextContent('6 dic 2026');
  });

  it('retoque D-157: aviso de barberos anuncia ambos sentidos, alinea por columna y ajusta el alto máximo', async () => {
    const cuatroBarberos = [
      barberoDia(LUIS, 'Luis', FECHA),
      barberoDia(DIEGO, 'Diego', FECHA),
      barberoDia('6f1c2a40-0000-4000-8000-000000000541', 'Mateo', FECHA),
      barberoDia('6f1c2a40-0000-4000-8000-000000000542', 'Sofía', FECHA),
    ];

    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([], [], cuatroBarberos));
    const contenedor = await screen.findByTestId('agenda-dia');

    // Simulamos viewport con espacio para 2 columnas visibles (60 px horas + 2 * 136 px = 332 px) de 4 (604 px total).
    let scrollActual = 0;
    Object.defineProperty(contenedor, 'clientWidth', { configurable: true, value: 332 });
    Object.defineProperty(contenedor, 'scrollWidth', { configurable: true, value: 604 });
    Object.defineProperty(contenedor, 'scrollLeft', {
      configurable: true,
      get: () => scrollActual,
      set: (v: number) => {
        scrollActual = v;
      },
    });
    const scrollToSpy = vi.fn(({ left }: { left?: number }) => {
      if (typeof left === 'number') scrollActual = left;
    });
    contenedor.scrollTo = scrollToSpy as unknown as typeof contenedor.scrollTo;

    const cabeceras = contenedor.querySelectorAll<HTMLElement>('[data-cabecera-barbero]');
    expect(cabeceras).toHaveLength(4);
    cabeceras.forEach((cab, idx) => {
      Object.defineProperty(cab, 'offsetLeft', { configurable: true, value: 60 + idx * 136 });
      Object.defineProperty(cab, 'offsetWidth', { configurable: true, value: 136 });
    });

    // Al inicio (scrollLeft = 0): faltan 2 barberos a la derecha.
    fireEvent.scroll(contenedor);
    const aviso = await screen.findByTestId('aviso-scroll-barberos');
    expect(within(aviso).getByTestId('texto-scroll-barberos')).toHaveTextContent(
      'Faltan 2 barberos por ver',
    );
    expect(contenedor.className).toContain('max-h-[calc(100dvh-20rem)]');

    const btnAnt = within(aviso).getByRole('button', { name: 'Ver barberos anteriores' });
    const btnSig = within(aviso).getByRole('button', { name: 'Ver barberos siguientes' });
    expect(btnAnt).toBeDisabled();
    expect(btnAnt).toHaveClass('min-h-11', 'min-w-11');
    expect(btnSig).not.toBeDisabled();
    expect(btnSig).toHaveClass('min-h-11', 'min-w-11');

    // Avanzar alinea al borde de la primera columna oculta (índice 2 -> offsetLeft 332 - 60 = 272).
    fireEvent.click(btnSig);
    expect(scrollToSpy).toHaveBeenCalledWith(expect.objectContaining({ left: 272 }));

    // Al final (scrollLeft = 272): solo quedan 2 barberos antes.
    fireEvent.scroll(contenedor);
    expect(within(aviso).getByTestId('texto-scroll-barberos')).toHaveTextContent(
      'Hay 2 barberos antes',
    );
    expect(btnAnt).not.toBeDisabled();
    expect(btnSig).toBeDisabled();

    // Retroceder vuelve al borde inicial (left: 0).
    fireEvent.click(btnAnt);
    expect(scrollToSpy).toHaveBeenLastCalledWith(expect.objectContaining({ left: 0 }));
  });

  it('D-157: dejar de atender y volver a atender actualiza las columnas de Agenda sin esperar 30 s', async () => {
    const MARCO_MEMBRESIA = corteFino.id;
    const MARCO_BARBERO = '6f1c2a40-0000-4000-8000-000000000510';
    let propietarioAtiende = true;

    const listaPersonal = () => [
      {
        membresiaId: MARCO_MEMBRESIA,
        rol: 'PROPIETARIO',
        estado: 'ACTIVO',
        usuario: { nombre: 'Marco', correo: 'marco@correo.com' },
        barbero: propietarioAtiende
          ? {
              id: MARCO_BARBERO,
              nombreVisible: 'Marco',
              urlFoto: null,
              puedeEditarHorario: true,
              servicios: [],
            }
          : null,
        citasFuturas: 0,
      },
      elementoPersonal(2, 'Luis', 'ACTIVO', LUIS),
    ];

    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () => {
      const datos = listaPersonal();
      return json({ datos, meta: { pagina: 1, limite: 50, total: datos.length } });
    });
    api.responder(`GET /barberias/${ID}/servicios`, () => json({ datos: [] }));
    api.responder(`GET /barberias/${ID}/horarios`, () => json({ datos: [] }));
    api.responder(`GET /barberias/${ID}/agenda`, () =>
      json({
        datos: {
          desde: FECHA,
          hasta: FECHA,
          completadas: null,
          ingresos: null,
          dias: [
            dia(
              FECHA,
              [],
              [],
              propietarioAtiende
                ? [barberoDia(MARCO_BARBERO, 'Marco', FECHA), barberoDia(LUIS, 'Luis', FECHA)]
                : [barberoDia(LUIS, 'Luis', FECHA)],
            ),
          ],
        },
      }),
    );
    api.responder(`PATCH /barberias/${ID}/personal/${MARCO_MEMBRESIA}`, (solicitud) => {
      const cuerpo = solicitud.cuerpo as { atiende?: boolean };
      if (typeof cuerpo?.atiende === 'boolean') propietarioAtiende = cuerpo.atiende;
      return json({ datos: listaPersonal()[0] });
    });
    api.responder('GET /usuarios/yo', () => json({ datos: propietario }));

    const { enrutador } = renderizarPanel(`/agenda?vista=dia&fecha=${FECHA}`);

    // Inicialmente Marco y Luis están en la agenda.
    const vistaInicial = await screen.findByTestId('agenda-dia');
    expect(
      Array.from(vistaInicial.querySelectorAll('[data-cabecera-barbero]')).map((el) =>
        el.textContent?.trim(),
      ),
    ).toEqual([expect.stringContaining('Marco'), expect.stringContaining('Luis')]);

    // Ir a Equipo -> Marco y pulsar «Dejar de atender».
    await act(async () => {
      await enrutador.navigate(`/equipo/${MARCO_MEMBRESIA}`);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Dejar de atender' }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Sí, dejar de atender' }));
    await waitFor(() => expect(propietarioAtiende).toBe(false));

    // Volver de inmediato a Agenda: la columna de Marco ya no está (sin esperar 30 s).
    await act(async () => {
      await enrutador.navigate(`/agenda?vista=dia&fecha=${FECHA}`);
    });
    await waitFor(() => {
      const vista = screen.getByTestId('agenda-dia');
      const nombres = Array.from(vista.querySelectorAll('[data-cabecera-barbero]')).map((el) =>
        el.textContent?.trim(),
      );
      expect(nombres).toHaveLength(1);
      expect(nombres[0]).toContain('Luis');
    });

    // Volver a Equipo -> Marco y activar «Yo también atiendo clientes».
    await act(async () => {
      await enrutador.navigate(`/equipo/${MARCO_MEMBRESIA}`);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Yo también atiendo clientes' }));
    await waitFor(() => expect(propietarioAtiende).toBe(true));

    // Volver de inmediato a Agenda: la columna de Marco reaparece.
    await act(async () => {
      await enrutador.navigate(`/agenda?vista=dia&fecha=${FECHA}`);
    });
    await waitFor(() => {
      const vista = screen.getByTestId('agenda-dia');
      const nombres = Array.from(vista.querySelectorAll('[data-cabecera-barbero]')).map((el) =>
        el.textContent?.trim(),
      );
      expect(nombres).toHaveLength(2);
      expect(nombres[0]).toContain('Marco');
      expect(nombres[1]).toContain('Luis');
    });
  });

  it('D-157: cambiar el horario de un barbero actualiza jornada y «+» en Agenda, y simular no invalida nada', async () => {
    let cierreSabado = '17:00';
    let horariosActuales = [
      {
        barberoId: null,
        diaSemana: 6,
        horaApertura: '09:00',
        horaCierre: '20:00',
        inicioPausa: null,
        finPausa: null,
      },
      {
        barberoId: LUIS,
        diaSemana: 6,
        horaApertura: '09:00',
        horaCierre: cierreSabado,
        inicioPausa: null,
        finPausa: null,
      },
    ];

    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
    );
    api.responder(`GET /barberias/${ID}/horarios`, () => json({ datos: horariosActuales }));
    api.responder(`GET /barberias/${ID}/agenda`, () =>
      json({
        datos: {
          desde: FECHA,
          hasta: FECHA,
          completadas: null,
          ingresos: null,
          dias: [
            dia(
              FECHA,
              [],
              [],
              [
                barberoDia(LUIS, 'Luis', FECHA, {
                  jornada: { inicio: '09:00', fin: cierreSabado },
                }),
              ],
            ),
          ],
        },
      }),
    );
    api.responder(`PUT /barberias/${ID}/horarios?simular=true`, () =>
      // Devolvemos una cita afectada para detenernos tras la simulación y verificar que no invalidó nada.
      json({
        datos: {
          horarios: [],
          citasAfectadas: [
            {
              id: CITA,
              iniciaEn: '2026-12-05T15:00:00.000Z',
              terminaEn: '2026-12-05T15:30:00.000Z',
              barbero: { id: LUIS, nombreVisible: 'Luis' },
              servicio: { id: '6f1c2a40-0000-4000-8000-000000000601', nombre: 'Degradado' },
            },
          ],
        },
      }),
    );
    api.responder(`PUT /barberias/${ID}/horarios`, () => {
      cierreSabado = '19:00';
      horariosActuales = [
        horariosActuales[0]!,
        { ...horariosActuales[1]!, horaCierre: cierreSabado },
      ];
      return json({ datos: { horarios: horariosActuales, citasAfectadas: [] } });
    });

    const { enrutador, clienteConsultas } = renderizarPanel(`/agenda?vista=dia&fecha=${FECHA}`);
    await screen.findByTestId('agenda-dia');

    // Inicialmente Luis cierra a las 17:00: tiene «+» a las 16:00 y NO a las 18:00.
    expect(
      screen.getByRole('button', { name: 'Registrar cita con Luis a las 16:00' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 18:00' }),
    ).toBeNull();

    // Ir a Horarios del barbero Luis y ampliar su cierre del sábado a 19:00.
    await act(async () => {
      await enrutador.navigate(`/horarios?barbero=${LUIS}`);
    });
    const cierre = await screen.findByLabelText('Cierre del sábado');
    expect(cierre).toHaveValue('17:00');
    fireEvent.change(cierre, { target: { value: '19:00' } });
    fireEvent.blur(cierre);

    const espiaInvalidar = vi.spyOn(clienteConsultas, 'invalidateQueries');
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }));

    // Tras la simulación (diálogo de confirmación abierto), NO debe haberse invalidado nada.
    const dialogo = await screen.findByRole('dialog');
    expect(espiaInvalidar).not.toHaveBeenCalled();

    // Confirmar el guardado real: invalida horarios, agenda y disponibilidad.
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Guardar igual' }));
    await waitFor(() => expect(cierreSabado).toBe('19:00'));
    expect(espiaInvalidar).toHaveBeenCalledWith({ queryKey: ['barberias', ID, 'agenda'] });
    expect(espiaInvalidar).toHaveBeenCalledWith({
      queryKey: ['barberias', ID, 'disponibilidad'],
    });

    // Volver de inmediato a Agenda: la jornada y el «+» de las 18:00 ya aparecen sin esperar 30 s.
    await act(async () => {
      await enrutador.navigate(`/agenda?vista=dia&fecha=${FECHA}`);
    });
    expect(
      await screen.findByRole('button', { name: 'Registrar cita con Luis a las 18:00' }),
    ).toBeInTheDocument();
  });
});
