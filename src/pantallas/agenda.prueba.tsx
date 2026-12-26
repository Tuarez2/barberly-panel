// Agenda (AGE-01 a AGE-05, ADM-08, AGE-11, RN-38): Día, Semana y Lista en la zona de la barbería.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

// 09:00 a 09:30 en Guayaquil (UTC-5).
const citaManana = cita(CITA, '2026-12-05T14:00:00.000Z', '2026-12-05T14:30:00.000Z');
const bloqueoDiego = {
  id: '6f1c2a40-0000-4000-8000-000000000950',
  barberoId: DIEGO,
  iniciaEn: '2026-12-05T18:00:00.000Z', // 13:00
  terminaEn: '2026-12-05T19:00:00.000Z', // 14:00
  motivo: 'Almuerzo',
};

const dia = (fecha: string, citas: unknown[] = [], bloqueos: unknown[] = []) => ({
  fecha,
  totalCitas: citas.length,
  citas,
  bloqueos,
  huecos: null,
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
  (citas: unknown[] = [citaManana], bloqueos: unknown[] = [bloqueoDiego]) =>
  () =>
    json({ datos: { desde: FECHA, hasta: FECHA, dias: [dia(FECHA, citas, bloqueos)] } });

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
    // Un espacio libre incluye el ícono "+" visible al pasar o con foco de teclado (T8.63).
    const huecoLibre = columnaLuis.getByRole('button', {
      name: 'Registrar cita con Luis a las 10:00',
    });
    expect(huecoLibre.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    expect(huecoLibre).toHaveClass('group');
    // Un espacio con cita no es un espacio libre.
    expect(
      screen.queryByRole('button', { name: 'Registrar cita con Luis a las 09:00' }),
    ).toBeNull();
    // La leyenda y los filtros ya no van sueltos: viven dentro del popover "Filtros".
    expect(screen.queryByRole('list', { name: 'Leyenda' })).toBeNull();
    fireEvent.click(screen.getByTestId('boton-filtros'));
    expect(await screen.findByRole('list', { name: 'Leyenda' })).toHaveTextContent('Ausente');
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
      // 2026-12-05 es sábado (diaSemana = 6); horario general 10:00-21:00; ahora = 15:30.
      abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([], []), undefined, [
        { diaSemana: 6, horaApertura: '10:00', horaCierre: '21:00' },
      ]);
      await screen.findByTestId('agenda-dia');

      expect(
        screen.queryByRole('button', { name: 'Registrar cita con Luis a las 08:00' }),
      ).toBeNull();
      expect(
        screen.queryByRole('button', { name: 'Registrar cita con Luis a las 09:00' }),
      ).toBeNull();
      expect(
        screen.getByRole('button', { name: 'Registrar cita con Luis a las 10:00' }),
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
      name: 'Registrar cita con Luis a las 10:15',
    });
    expect(espacio.tagName).toBe('BUTTON');

    const comprobarDestino = () => {
      const { pathname, search } = enrutador.state.location;
      expect(pathname).toBe('/agenda/citas/nueva');
      const params = new URLSearchParams(search);
      expect(params.get('barberoId')).toBe(LUIS);
      expect(params.get('fecha')).toBe(FECHA);
      expect(params.get('hora')).toBe('10:15');
    };

    fireEvent.click(espacio);
    await waitFor(comprobarDestino);

    await enrutador.navigate(`/agenda?vista=dia&fecha=${FECHA}`);
    const otra = await screen.findByRole('button', { name: 'Registrar cita con Luis a las 10:15' });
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

  it('un día sin citas lo dice y deja los espacios libres', async () => {
    abrir(`/agenda?vista=dia&fecha=${FECHA}`, respuestaDia([], []));
    expect(await screen.findByText('Sin citas este día')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Registrar cita con Diego a las 08:00' }),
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
    api.responder(`GET /barberias/${ID}/agenda`, respuestaDia([], []));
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
