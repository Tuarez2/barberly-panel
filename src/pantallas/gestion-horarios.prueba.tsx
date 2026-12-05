import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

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
const BARBERO_ID = '6f1c2a40-0000-4000-8000-000000000701';
const GET_HORARIOS = `GET /barberias/${ID}/horarios`;
const PUT_HORARIOS = `PUT /barberias/${ID}/horarios`;
const GET_BARBERIA = `GET /barberias/${ID}`;
const GET_PERSONAL = `GET /barberias/${ID}/personal`;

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

// Lunes con pausa, martes y sabado; el resto cerrado. Luis tiene horario propio el lunes.
const HORARIOS = [
  fila(1, { inicioPausa: '13:00', finPausa: '14:00' }),
  fila(2),
  fila(6, { horaApertura: '10:00', horaCierre: '14:00' }),
  fila(1, { barberoId: BARBERO_ID, horaApertura: '10:00', horaCierre: '16:00' }),
];

const sinBarbero = ({ barberoId: _barberoId, ...dia }: ReturnType<typeof fila>) => dia;

const cita = {
  id: '6f1c2a40-0000-4000-8000-000000000801',
  iniciaEn: '2026-12-08T22:30:00.000Z',
  terminaEn: '2026-12-08T23:00:00.000Z',
  barbero: { id: BARBERO_ID, nombreVisible: 'Luis' },
  servicio: { id: '6f1c2a40-0000-4000-8000-000000000601', nombre: 'Corte clásico' },
};

function preparar(horarios: unknown[] = HORARIOS) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_HORARIOS, () => json({ datos: horarios }));
  api.responder(GET_BARBERIA, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
  );
  api.responder(GET_PERSONAL, () =>
    json({
      datos: [
        { membresiaId: 'm1', barbero: { id: BARBERO_ID, nombreVisible: 'Luis' } },
        { membresiaId: 'm2', barbero: null },
      ],
      meta: { total: 2 },
    }),
  );
  return api;
}

async function abrirDia(slug: string, horarios: unknown[] = HORARIOS) {
  const api = preparar(horarios);
  const resultado = renderizarPanel(`/horarios/${slug}`);
  await screen.findByRole('form');
  return { api, ...resultado };
}

// SelectorHora: se escribe la hora y se confirma al salir del campo.
function elegir(etiqueta: string, valor: string) {
  const campo = screen.getByLabelText(etiqueta);
  fireEvent.change(campo, { target: { value: valor } });
  fireEvent.blur(campo);
}

// Con cambios aparece la barra inferior con Guardar.
const guardar = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

describe('Horarios (ADM-05, D-31, D-44)', () => {
  it('desde Gestion lista el horario general por dia y los barberos con horario propio', async () => {
    const api = preparar();
    const { enrutador } = renderizarPanel('/resumen');

    fireEvent.click(await screen.findByRole('link', { name: /Horarios/ }));
    await screen.findByRole('heading', { name: 'Horarios' });
    expect(rutaActual(enrutador)).toBe('/horarios');

    const general = await screen.findByRole('region', { name: 'Horario de la barbería' });
    const dias = within(general).getAllByRole('link');
    expect(dias.map((dia) => dia.getAttribute('aria-label'))).toEqual([
      'Editar Lunes',
      'Editar Martes',
      'Editar Miércoles',
      'Editar Jueves',
      'Editar Viernes',
      'Editar Sábado',
      'Editar Domingo',
    ]);
    expect(dias[0]).toHaveTextContent('09:00 – 18:00 · Pausa 13:00 – 14:00');
    expect(dias[0]).toHaveAttribute('href', '/horarios/lunes');
    expect(dias[2]).toHaveTextContent('Cerrado');
    expect(dias[5]).toHaveTextContent('10:00 – 14:00');

    const barberos = await screen.findByRole('region', { name: 'Barberos con horario propio' });
    expect(await within(barberos).findByText('Luis')).toBeInTheDocument();
    expect(within(barberos).getByText('10:00 – 16:00')).toBeInTheDocument();
    expect(within(barberos).queryByRole('link')).not.toBeInTheDocument();
    expect(api.solicitudes(GET_HORARIOS)[0]?.autorizacion).toBe('Bearer acceso-nuevo');
  });

  it('D-07: sin dias de atencion avisa que no se puede reservar', async () => {
    const api = preparar([]);
    renderizarPanel('/horarios');

    expect(await screen.findByText(/Aún no tienes días de atención/)).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Barberos con horario propio' }),
    ).not.toBeInTheDocument();
    expect(api.solicitudes(GET_PERSONAL)).toHaveLength(0);
  });

  it('sin red muestra el error y reintenta', async () => {
    const api = preparar();
    api.responder(GET_HORARIOS, sinRed, () => json({ datos: HORARIOS }));
    renderizarPanel('/horarios');

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tus horarios.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('link', { name: 'Editar Lunes' })).toBeInTheDocument();
  });

  it('HU-AUT-02: un usuario sin membresia PROPIETARIO no llega a Horarios', async () => {
    const api = conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    const { enrutador } = renderizarPanel('/horarios/lunes');

    await screen.findByRole('heading', { name: 'Este panel es para propietarios' });
    expect(rutaActual(enrutador)).toBe('/sin-acceso');
    expect(api.solicitudes(GET_HORARIOS)).toHaveLength(0);
  });
});

describe('Editar dia (ADM-05, RN-10, RN-24, D-31)', () => {
  it('abre el dia con sus horas y su pausa', async () => {
    const api = preparar();
    renderizarPanel('/horarios');

    fireEvent.click(await screen.findByRole('link', { name: 'Editar Lunes' }));
    await screen.findByRole('heading', { name: 'Horario del lunes' });
    expect(screen.getByRole('navigation', { name: 'Migas de pan' })).toHaveTextContent('Lunes');
    expect(screen.getByRole('switch', { name: 'Abierto este día' })).toBeChecked();
    expect(screen.getByLabelText('Apertura')).toHaveValue('09:00');
    expect(screen.getByLabelText('Cierre')).toHaveValue('18:00');
    expect(screen.getByRole('switch', { name: 'Con pausa' })).toBeChecked();
    expect(screen.getByLabelText('Inicio de la pausa')).toHaveValue('13:00');
    expect(screen.getByLabelText('Fin de la pausa')).toHaveValue('14:00');
    expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(0);
  });

  it('RN-10: SelectorHora ofrece solo bloques de 15 minutos y no hay <select> de horas', async () => {
    await abrirDia('lunes');
    const campo = screen.getByRole('combobox', { name: 'Apertura' });
    fireEvent.focus(campo);
    const opciones = within(screen.getByRole('listbox'))
      .getAllByRole('option')
      .map((opcion) => opcion.textContent ?? '');
    expect(opciones).toHaveLength(96);
    expect(opciones[0]).toBe('00:00');
    expect(opciones.at(-1)).toBe('23:45');
    expect(opciones.every((hora) => /:(00|15|30|45)$/.test(hora))).toBe(true);
    expect(document.querySelector('select')).toBeNull();
  });

  it('ADM-05: PUT reemplaza todo el horario con los demas dias tal cual y vuelve a Horarios', async () => {
    const { api, enrutador } = await abrirDia('martes');
    api.responder(PUT_HORARIOS, () => json({ datos: { horarios: [], citasAfectadas: [] } }));

    elegir('Cierre', '17:00');
    fireEvent.click(screen.getByRole('switch', { name: 'Con pausa' }));
    elegir('Inicio de la pausa', '12:30');
    elegir('Fin de la pausa', '13:15');
    guardar();

    expect(await screen.findByText('Guardamos el horario del martes.')).toBeInTheDocument();
    expect(rutaActual(enrutador)).toBe('/horarios');
    const [solicitud] = api.solicitudes(PUT_HORARIOS);
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(solicitud?.cuerpo).toEqual({
      horarios: [
        sinBarbero(HORARIOS[0]!),
        {
          diaSemana: 2,
          horaApertura: '09:00',
          horaCierre: '17:00',
          inicioPausa: '12:30',
          finPausa: '13:15',
        },
        sinBarbero(HORARIOS[2]!),
      ],
    });
    // Se vuelven a pedir los horarios y la barberia (publicada puede cambiar, D-07).
    expect(api.solicitudes(GET_HORARIOS).length).toBeGreaterThanOrEqual(2);
  });

  it('D-31: abrir un dia cerrado lo agrega y cerrar uno lo omite del PUT', async () => {
    const { api } = await abrirDia('domingo');
    api.responder(PUT_HORARIOS, () => json({ datos: { horarios: [], citasAfectadas: [] } }));
    expect(screen.getByRole('switch', { name: 'Abierto este día' })).not.toBeChecked();
    expect(screen.queryByLabelText('Apertura')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: 'Abierto este día' }));
    elegir('Apertura', '10:00');
    elegir('Cierre', '13:00');
    guardar();
    await screen.findByText('Guardamos el horario del domingo.');
    expect(api.solicitudes(PUT_HORARIOS)[0]?.cuerpo).toEqual({
      horarios: [
        {
          diaSemana: 0,
          horaApertura: '10:00',
          horaCierre: '13:00',
          inicioPausa: null,
          finPausa: null,
        },
        ...[HORARIOS[0]!, HORARIOS[1]!, HORARIOS[2]!].map(sinBarbero),
      ],
    });

    fireEvent.click(await screen.findByRole('link', { name: 'Editar Sábado' }));
    fireEvent.click(await screen.findByRole('switch', { name: 'Abierto este día' }));
    guardar();
    await screen.findByText('Guardamos el horario del sábado.');
    expect(api.solicitudes(PUT_HORARIOS)[1]?.cuerpo).toEqual({
      horarios: [HORARIOS[0]!, HORARIOS[1]!].map(sinBarbero),
    });
  });

  it('ADM-05: valida cierre y pausa antes de enviar', async () => {
    const { api } = await abrirDia('martes');

    elegir('Cierre', '09:00');
    guardar();
    expect(
      await screen.findByText('La hora de cierre debe ser posterior a la de apertura'),
    ).toBeInTheDocument();

    elegir('Cierre', '18:00');
    fireEvent.click(screen.getByRole('switch', { name: 'Con pausa' }));
    elegir('Inicio de la pausa', '07:00');
    elegir('Fin de la pausa', '08:00');
    guardar();
    expect(await screen.findByText('La pausa debe estar dentro del horario')).toBeInTheDocument();
    expect(api.solicitudes(PUT_HORARIOS)).toHaveLength(0);
  });

  it('DATOS_INVALIDOS de la API se muestra junto al campo de este dia', async () => {
    const { api, enrutador } = await abrirDia('martes');
    api.responder(PUT_HORARIOS, () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'horarios.1.horaCierre', mensaje: 'Cierre no permitido' },
        { campo: 'horarios.0.horaCierre', mensaje: 'De otro día' },
      ]),
    );

    elegir('Cierre', '17:00');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByText('Cierre no permitido')).toBeInTheDocument();
    expect(screen.queryByText('De otro día')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Cierre')).toHaveAttribute('aria-invalid', 'true');
    expect(rutaActual(enrutador)).toBe('/horarios/martes');
  });

  it('RN-05: FUERA_DE_HORARIO se traduce', async () => {
    const { api } = await abrirDia('lunes');
    api.responder(PUT_HORARIOS, () => errorApi('FUERA_DE_HORARIO', 422));

    elegir('Cierre', '19:00');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ese horario queda fuera del horario de atención de la barbería.',
    );
  });

  it('RN-24: muestra las citas que ya no caben sin cancelar ninguna', async () => {
    const { api } = await abrirDia('martes');
    api.responder(PUT_HORARIOS, () => json({ datos: { horarios: [], citasAfectadas: [cita] } }));

    elegir('Cierre', '17:00');
    guardar();

    const afectadas = await screen.findByRole('region', { name: 'Citas fuera del nuevo horario' });
    expect(within(afectadas).getByText(/No cancelamos ninguna/)).toBeInTheDocument();
    // 22:30 UTC es 17:30 en Guayaquil; espera la zonaHoraria de la barberia (nunca la del equipo).
    expect(await within(afectadas).findByText('17:30 – 18:00')).toBeInTheDocument();
    expect(within(afectadas).getByText(/8 de diciembre/)).toBeInTheDocument();
    expect(within(afectadas).getByText('Corte clásico con Luis')).toBeInTheDocument();
    const metodos = api.fetch.mock.calls.map(([, init]) => init?.method ?? 'GET');
    expect(metodos.filter((metodo) => metodo !== 'GET' && metodo !== 'POST')).toEqual(['PUT']);
  });

  it('RN-24: mientras no llega la zonaHoraria muestra carga y nunca formatea en UTC', async () => {
    const { api } = await abrirDia('martes');
    api.responder(PUT_HORARIOS, () => json({ datos: { horarios: [], citasAfectadas: [cita] } }));
    let resolverBarberia!: (respuesta: Response) => void;
    api.responder(
      GET_BARBERIA,
      () =>
        new Promise<Response>((resolver) => {
          resolverBarberia = resolver;
        }),
    );

    elegir('Cierre', '17:00');
    guardar();

    const afectadas = await screen.findByRole('region', { name: 'Citas fuera del nuevo horario' });
    expect(within(afectadas).getByRole('status')).toHaveTextContent(
      'Cargando horarios de las citas afectadas…',
    );
    expect(within(afectadas).queryByText('22:30 – 23:00')).not.toBeInTheDocument();

    resolverBarberia(
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
    );
    expect(await within(afectadas).findByText('17:30 – 18:00')).toBeInTheDocument();
  });

  it('un dia que no existe no se muestra', async () => {
    preparar();
    renderizarPanel('/horarios/feriado');

    expect(await screen.findByRole('alert')).toHaveTextContent('No encontramos ese día.');
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });
});
