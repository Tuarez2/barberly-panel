// Horarios: grilla semanal con pestañas (ADM-05, D-31, D-44, RN-05, RN-24), simulación del PUT y
// redirecciones de las rutas viejas de un día.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, describe, expect, it } from 'vitest';

import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  sinRed,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const LUIS = '6f1c2a40-0000-4000-8000-000000000701';
const PEDRO = '6f1c2a40-0000-4000-8000-000000000702';
const ANA = '6f1c2a40-0000-4000-8000-000000000703';
const MEMBRESIA_LUIS = '6f1c2a40-0000-4000-8000-000000000711';
const CITA = '6f1c2a40-0000-4000-8000-000000000801';
const GET_HORARIOS = `GET /barberias/${ID}/horarios`;
const PUT_HORARIOS = `PUT /barberias/${ID}/horarios`;

function fila(diaSemana: number, cambios: Record<string, unknown> = {}) {
  return {
    barberoId: null,
    diaSemana,
    horaApertura: '09:00',
    horaCierre: '18:00',
    inicioPausa: null,
    finPausa: null,
    ...cambios,
  };
}

// Barbería: lunes con pausa, martes y sábado. Luis tiene horario propio el lunes; Pedro no tiene.
const HORARIOS = [
  fila(1, { inicioPausa: '13:00', finPausa: '14:00' }),
  fila(2),
  fila(6, { horaApertura: '10:00', horaCierre: '14:00' }),
  fila(1, { barberoId: LUIS, horaApertura: '10:00', horaCierre: '16:00' }),
];

function elemento(membresiaId: string, barberoId: string, nombre: string, estado = 'ACTIVO') {
  return {
    membresiaId,
    rol: 'BARBERO',
    estado,
    usuario: { nombre, correo: `${nombre}@correo.com` },
    barbero: {
      id: barberoId,
      nombreVisible: nombre,
      urlFoto: null,
      puedeEditarHorario: false,
      servicios: [],
    },
    citasFuturas: 0,
  };
}

const PERSONAL = [
  elemento(MEMBRESIA_LUIS, LUIS, 'Luis'),
  elemento('6f1c2a40-0000-4000-8000-000000000712', PEDRO, 'Pedro'),
  elemento('6f1c2a40-0000-4000-8000-000000000713', ANA, 'Ana', 'INACTIVO'),
];

const citaAfectada = {
  id: CITA,
  iniciaEn: '2026-12-09T04:50:00.000Z', // 23:50 del 8 en Guayaquil
  terminaEn: '2026-12-09T05:20:00.000Z',
  barbero: { id: LUIS, nombreVisible: 'Luis' },
  servicio: { id: '6f1c2a40-0000-4000-8000-000000000601', nombre: 'Corte clásico' },
};

const ok = (citasAfectadas: unknown[] = []) => json({ datos: { horarios: [], citasAfectadas } });

function preparar(horarios: unknown[] = HORARIOS) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_HORARIOS, () => json({ datos: horarios }));
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({ datos: PERSONAL, meta: { pagina: 1, limite: 50, total: PERSONAL.length } }),
  );
  api.responder(`GET /citas/${CITA}`, () =>
    json({ datos: { id: CITA, cliente: { nombre: 'Ana Paz', telefono: '+593999999999' } } }),
  );
  api.responder(PUT_HORARIOS, () => ok());
  return api;
}

async function abrir(ruta = '/horarios') {
  const api = preparar();
  const vista = renderizarPanel(ruta);
  await screen.findByRole('combobox', { name: 'Horario de' });
  return { api, ...vista };
}

async function elegirPersona(nombre: string) {
  fireEvent.click(screen.getByRole('combobox', { name: 'Horario de' }));
  fireEvent.click(await screen.findByRole('option', { name: nombre }));
}

// SelectorHora: se escribe la hora y se confirma al salir del campo.
function elegir(etiqueta: string, valor: string) {
  const campo = screen.getByLabelText(etiqueta);
  fireEvent.change(campo, { target: { value: valor } });
  fireEvent.blur(campo);
}

const guardar = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
const interruptor = (nombre: string) => screen.getByRole('switch', { name: nombre });
const cuerpos = (api: ReturnType<typeof preparar>) =>
  api.solicitudes(PUT_HORARIOS).map((solicitud) => solicitud.cuerpo);
const urlsPut = (api: ReturnType<typeof preparar>) =>
  api.fetch.mock.calls
    .filter(([, init]) => init?.method === 'PUT')
    .map(([entrada]) => String(entrada));

describe('Horarios, grilla y selector (ADM-05, D-44, D-155)', () => {
  it('muestra 7 filas y un selector "Horario de" sin pestañas anidadas', async () => {
    await abrir();

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    const selector = screen.getByRole('combobox', { name: 'Horario de' });
    expect(selector).toHaveTextContent('Toda la barbería');
    fireEvent.click(selector);
    const opciones = await screen.findAllByRole('option');
    expect(opciones.map((o) => o.textContent)).toEqual(['Toda la barbería', 'Luis', 'Pedro']);
    fireEvent.keyDown(selector, { key: 'Escape' });

    const lista = screen.getByRole('list', { name: 'Horario semanal' });
    expect(within(lista).getAllByRole('group')).toHaveLength(7);
    expect(screen.getByLabelText('Apertura del lunes')).toHaveValue('09:00');
    expect(screen.getByLabelText('Inicio de la pausa del lunes')).toHaveValue('13:00');
    expect(interruptor('Abierto el martes')).toBeChecked();
    expect(interruptor('Abierto el miércoles')).not.toBeChecked();
    expect(screen.queryByLabelText('Apertura del miércoles')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Cierre del sábado')).toHaveValue('14:00');
  });

  it('cambia de barbero con ?barbero= y se puede abrir enlazada; barbero inexistente vuelve a Toda la barbería', async () => {
    const { enrutador, unmount } = await abrir();
    await elegirPersona('Luis');

    await waitFor(() => expect(screen.getByLabelText('Cierre del lunes')).toHaveValue('16:00'));
    expect(enrutador.state.location.search).toBe(`?barbero=${LUIS}`);
    unmount();

    const directa = await abrir(`/horarios?barbero=${LUIS}`);
    expect(screen.getByRole('combobox', { name: 'Horario de' })).toHaveTextContent('Luis');
    expect(screen.getByLabelText('Apertura del lunes')).toHaveValue('10:00');
    directa.unmount();

    await abrir('/horarios?barbero=inexistente');
    expect(screen.getByRole('combobox', { name: 'Horario de' })).toHaveTextContent(
      'Toda la barbería',
    );
    expect(screen.getByLabelText('Apertura del lunes')).toHaveValue('09:00');
  });

  it('D-155: con cambios sin guardar, cambiar el selector pide confirmación y conservar valor si se queda', async () => {
    const { enrutador } = await abrir();
    elegir('Cierre del martes', '17:00');

    await elegirPersona('Luis');
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Seguir editando' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.getByRole('combobox', { name: 'Horario de' })).toHaveTextContent(
      'Toda la barbería',
    );
    expect(enrutador.state.location.search).toBe('');

    await elegirPersona('Luis');
    const segundo = await screen.findByRole('alertdialog');
    fireEvent.click(within(segundo).getByRole('button', { name: 'Salir sin guardar' }));
    await waitFor(() => expect(enrutador.state.location.search).toBe(`?barbero=${LUIS}`));
    expect(screen.getByRole('combobox', { name: 'Horario de' })).toHaveTextContent('Luis');
  });

  it('D-155: el contador en Cierres sale solo con Toda la barbería y la pestaña Horarios conserva el suyo', async () => {
    const api = preparar();
    api.responder(`GET /barberias/${ID}/bloqueos`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 1, total: 3 } }),
    );
    renderizarPanel('/horarios');
    await screen.findByRole('combobox', { name: 'Horario de' });

    const pestanas = screen.getByRole('navigation', { name: 'Pestañas de Mi barbería' });
    expect(
      await within(pestanas).findByRole('link', { name: 'Horarios, 3 bloqueos por aprobar' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Feriados y cierres, 3 bloqueos por aprobar' }),
    ).toBeInTheDocument();

    await elegirPersona('Luis');
    expect(
      await screen.findByRole('link', { name: 'Agregar bloqueo o día libre' }),
    ).toBeInTheDocument();
    expect(
      within(pestanas).getByRole('link', { name: 'Horarios, 3 bloqueos por aprobar' }),
    ).toBeInTheDocument();
  });

  it('la pestaña de un barbero sin horario explica que no trabaja y copia el de la barbería', async () => {
    const { api } = await abrir(`/horarios?barbero=${PEDRO}`);

    expect(screen.getByText(/sin horario no trabaja/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Usar el horario del local' }));
    expect(screen.getByLabelText('Apertura del lunes')).toHaveValue('09:00');
    expect(interruptor('Pausa del lunes')).toBeChecked();

    guardar();
    await waitFor(() => expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(2));
    expect(cuerpos(api)[1]).toMatchObject({
      barberoId: PEDRO,
      horarios: [
        { diaSemana: 1, horaApertura: '09:00', horaCierre: '18:00' },
        { diaSemana: 2 },
        { diaSemana: 6, horaApertura: '10:00', horaCierre: '14:00' },
      ],
    });
  });

  it('confirma antes de reemplazar el horario propio, copia pausas y espera a Guardar', async () => {
    const { api } = await abrir(`/horarios?barbero=${LUIS}`);
    const copiar = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Usar el horario del local' }));
    copiar();
    const primera = await screen.findByRole('alertdialog');
    fireEvent.click(within(primera).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByLabelText('Apertura del lunes')).toHaveValue('10:00');
    copiar();
    const segunda = await screen.findByRole('alertdialog');
    fireEvent.click(within(segunda).getByRole('button', { name: 'Copiar horario' }));
    expect(screen.getByLabelText('Apertura del lunes')).toHaveValue('09:00');
    expect(screen.getByLabelText('Inicio de la pausa del lunes')).toHaveValue('13:00');
    expect(
      screen.queryByRole('button', { name: 'Usar el horario del local' }),
    ).not.toBeInTheDocument();
    expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(0);
    guardar();
    await waitFor(() => expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(2));
  });
});

describe('Horarios, edición de la grilla (RN-10, D-31, T8.64)', () => {
  it('T8.64: sin "Abierto" repetido, sin "Copiar a…" por fila, y Feriados + Copiar horario… + Guardado en una fila', async () => {
    await abrir();

    const barra = screen.getByTestId('barra-acciones-horarios');
    expect(within(barra).getByRole('link', { name: 'Feriados y cierres' })).toBeInTheDocument();
    expect(within(barra).getByRole('button', { name: 'Copiar horario…' })).toBeInTheDocument();
    expect(within(barra).getByTestId('estado-guardado-horarios')).toHaveTextContent('Guardado');

    expect(screen.queryByRole('button', { name: /Copiar el lunes a/ })).not.toBeInTheDocument();
    const lunes = screen.getByRole('group', { name: 'Lunes' });
    expect(within(lunes).queryByText('Abierto')).not.toBeInTheDocument();
    const domingo = screen.getByRole('group', { name: 'Domingo' });
    expect(within(domingo).getByText('Cerrado')).toBeInTheDocument();
  });

  it('Feriados y cierres se muestra como botón con ícono (sin subrayado rojo)', async () => {
    await abrir();
    const botonCierres = screen.getByRole('link', { name: 'Feriados y cierres' });
    expect(botonCierres).toHaveAttribute('href', '/horarios/cierres');
    expect(botonCierres).toHaveAttribute('data-slot', 'button');
    expect(botonCierres.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
  });

  it('Copiar horario… abre un diálogo con día origen, casillas de destino y atajo Lunes a viernes', async () => {
    await abrir();
    expect(screen.queryByLabelText('Desde el día')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Aplicar de lunes a viernes' }),
    ).not.toBeInTheDocument();

    elegir('Cierre del martes', '17:00');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar horario…' }));

    const dialogo = await screen.findByRole('dialog', { name: 'Copiar horario' });
    fireEvent.change(within(dialogo).getByLabelText('Día de origen'), { target: { value: '2' } });
    expect(within(dialogo).queryByRole('checkbox', { name: 'Martes' })).not.toBeInTheDocument();

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Lunes a viernes' }));
    for (const nombre of ['Lunes', 'Miércoles', 'Jueves', 'Viernes']) {
      expect(within(dialogo).getByRole('checkbox', { name: nombre })).toBeChecked();
    }
    expect(within(dialogo).getByRole('checkbox', { name: 'Sábado' })).not.toBeChecked();

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Aplicar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    for (const dia of ['lunes', 'miércoles', 'jueves', 'viernes']) {
      expect(screen.getByLabelText(`Cierre del ${dia}`)).toHaveValue('17:00');
    }
    expect(screen.getByLabelText('Cierre del sábado')).toHaveValue('14:00');
  });

  it('cerrar un día lo omite del PUT', async () => {
    const { api } = await abrir();
    fireEvent.click(interruptor('Abierto el martes'));
    expect(screen.queryByLabelText('Apertura del martes')).not.toBeInTheDocument();
    guardar();

    await waitFor(() => expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(2));
    const enviado = cuerpos(api)[1] as { horarios: { diaSemana: number }[] };
    expect(enviado.horarios.map((dia) => dia.diaSemana)).toEqual([1, 6]);
  });

  it('un error de validación aparece junto al campo y bloquea Guardar', async () => {
    const { api } = await abrir();
    elegir('Cierre del martes', '08:00');

    expect(screen.getByText('El cierre debe ser después de la apertura')).toBeInTheDocument();
    expect(screen.getByLabelText('Cierre del martes')).toBeInvalid();
    const boton = screen.getByRole('button', { name: 'Guardar' });
    expect(boton).toBeDisabled();
    fireEvent.click(boton);
    expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(0);
  });
});

describe('Horarios, pestaña de un barbero (RN-05)', () => {
  it('muestra el horario de la barbería como referencia y avisa si se sale de él', async () => {
    await abrir(`/horarios?barbero=${LUIS}`);
    const lunes = screen.getByRole('group', { name: 'Lunes' });
    expect(
      within(lunes).getByText('Barbería: 09:00 – 18:00 · Pausa 13:00 – 14:00'),
    ).toBeInTheDocument();
    expect(within(lunes).queryByText(/Abre antes/)).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('group', { name: 'Domingo' })).getByText('Barbería: Cerrado'),
    ).toBeInTheDocument();

    elegir('Apertura del lunes', '08:00');
    expect(within(lunes).getByText('Abre antes que la barbería')).toBeInTheDocument();
    elegir('Cierre del lunes', '19:00');
    expect(
      within(lunes).getByText('Abre antes que la barbería y Cierra después que la barbería'),
    ).toBeInTheDocument();

    fireEvent.click(interruptor('Abierto el domingo'));
    expect(
      within(screen.getByRole('group', { name: 'Domingo' })).getByText(
        'La barbería cierra este día',
      ),
    ).toBeInTheDocument();
  });
});

describe('Horarios, guardado con simulación (RN-24)', () => {
  it('sin citas afectadas simula y guarda directo con un aviso de éxito', async () => {
    const { api } = await abrir();
    elegir('Cierre del martes', '17:00');
    guardar();

    expect(await screen.findByText('Guardamos los horarios.')).toBeInTheDocument();
    expect(urlsPut(api).map((url) => url.includes('simular=true'))).toEqual([true, false]);
    expect(cuerpos(api)[1]).toMatchObject({
      horarios: expect.arrayContaining([
        expect.objectContaining({ diaSemana: 2, horaCierre: '17:00' }),
      ]),
    });
    expect(
      screen.queryByRole('region', { name: 'Tienes cambios sin guardar' }),
    ).not.toBeInTheDocument();
  });

  it('con citas afectadas abre el diálogo: Volver no guarda y Guardar igual hace el PUT real', async () => {
    const { api } = await abrir();
    api.responder(
      PUT_HORARIOS,
      () => ok([citaAfectada]),
      () => ok([citaAfectada]),
      () => ok([citaAfectada]),
    );
    elegir('Cierre del martes', '17:00');
    guardar();

    const dialogo = await screen.findByRole('dialog', { name: 'Citas fuera del nuevo horario' });
    expect(within(dialogo).getByText(/No cancelamos ninguna cita/)).toBeInTheDocument();
    expect(await within(dialogo).findByText(/Ana Paz/)).toBeInTheDocument();
    expect(within(dialogo).getByText(/Corte clásico con Luis/)).toBeInTheDocument();
    expect(within(dialogo).getByRole('link', { name: /Ana Paz/ })).toHaveAttribute(
      'href',
      `/agenda/citas/${CITA}`,
    );

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Volver' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(urlsPut(api)).toHaveLength(1);

    guardar();
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar igual' }));
    await waitFor(() => expect(urlsPut(api)).toHaveLength(3));
    expect(urlsPut(api)[2]).not.toContain('simular');
    expect(await screen.findByText(/Guardamos tu horario, pero estas citas/)).toBeInTheDocument();
  });

  it('muestra FUERA_DE_HORARIO con un texto claro', async () => {
    const { api } = await abrir(`/horarios?barbero=${LUIS}`);
    api.responder(PUT_HORARIOS, () => errorApi('FUERA_DE_HORARIO', 422));
    elegir('Cierre del lunes', '17:00');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /fuera del horario de atención de la barbería/,
    );
    expect(urlsPut(api)).toHaveLength(1);
  });

  describe('zona horaria', () => {
    const zonaOriginal = Settings.defaultZone;
    afterEach(() => {
      Settings.defaultZone = zonaOriginal;
    });

    it('la cita de las 23:50 se ve en la zona de la barbería con el navegador en Asia/Tokyo', async () => {
      Settings.defaultZone = 'Asia/Tokyo';
      const { api } = await abrir();
      api.responder(PUT_HORARIOS, () => ok([citaAfectada]));
      elegir('Cierre del martes', '17:00');
      guardar();

      const dialogo = await screen.findByRole('dialog');
      const texto = (await within(dialogo).findByText(/23:50/)).parentElement?.textContent;
      expect(texto).toContain('23:50 – 00:20');
      expect(texto).toMatch(/8 de diciembre/);
      expect(texto).not.toContain('13:50');
    });
  });
});

describe('Horarios, estados y redirecciones', () => {
  it('muestra la carga mientras llegan los horarios', async () => {
    const api = preparar();
    api.responder(GET_HORARIOS, () => new Promise<Response>(() => {}));
    renderizarPanel('/horarios');

    expect(
      await screen.findByRole('status', { name: 'Cargando tus horarios…' }),
    ).toBeInTheDocument();
  });

  it('sin red muestra el error y reintenta', async () => {
    const api = preparar();
    api.responder(GET_HORARIOS, sinRed, () => json({ datos: HORARIOS }));
    renderizarPanel('/horarios');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus horarios.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByLabelText('Apertura del lunes')).toBeInTheDocument();
  });

  it('D-31: sin días de atención avisa que no se puede reservar', async () => {
    preparar([]);
    renderizarPanel('/horarios');

    expect(await screen.findByText(/Aún no tienes días de atención/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Apertura del lunes')).not.toBeInTheDocument();
  });

  it.each([
    ['/horarios/lunes', ''],
    ['/gestion/horarios', ''],
    ['/gestion/horarios/martes', ''],
    [`/equipo/${MEMBRESIA_LUIS}/horarios/lunes`, `?barbero=${LUIS}`],
    [`/gestion/personal/${MEMBRESIA_LUIS}/horarios/lunes`, `?barbero=${LUIS}`],
  ])('la ruta vieja %s redirige a /horarios%s', async (ruta, busqueda) => {
    preparar();
    const { enrutador } = renderizarPanel(ruta);

    await screen.findByRole('combobox', { name: 'Horario de' });
    expect(rutaActual(enrutador)).toBe('/horarios');
    expect(enrutador.state.location.search).toBe(busqueda);
  });
});
