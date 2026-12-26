// Resumen y Configura tu barbería (PNL-02, PNL-03, ADM-13, RN-37).
import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const MEMBRESIA_INVITADA = '6f1c2a40-0000-4000-8000-000000000999';

const CODIGOS = [
  'DATOS',
  'UBICACION',
  'SERVICIOS',
  'HORARIO',
  'EQUIPO',
  'HORARIO_BARBEROS',
  'PORTADA',
] as const;
const TODOS: readonly (typeof CODIGOS)[number][] = CODIGOS.filter((codigo) => codigo !== 'PORTADA');
const MEMBRESIA_BARBERO = '6f1c2a40-0000-4000-8000-000000000998';

function configuracion(
  completos: string[],
  publicada = false,
  visibilidad: { visibleParaClientes?: boolean; fechaRegresoEn?: string | null } = {},
) {
  const requeridos = TODOS.filter(
    (codigo) =>
      !publicada ||
      completos.includes(codigo) ||
      (codigo !== 'UBICACION' && codigo !== 'HORARIO_BARBEROS'),
  );
  return {
    publicada,
    visibleParaClientes: visibilidad.visibleParaClientes ?? true,
    fechaRegresoEn: visibilidad.fechaRegresoEn ?? null,
    activo: true,
    progreso: {
      completos: requeridos.filter((c) => completos.includes(c)).length,
      total: requeridos.length,
    },
    pasos: CODIGOS.map((codigo) => ({
      codigo,
      requerido: requeridos.includes(codigo),
      completo: completos.includes(codigo),
      ...(codigo === 'HORARIO_BARBEROS' ? { cantidad: 2, membresiaId: MEMBRESIA_BARBERO } : {}),
      ...(codigo === 'EQUIPO' && completos.includes('EQUIPO')
        ? { membresiaId: MEMBRESIA_BARBERO }
        : {}),
    })),
  };
}

const BARBERO_MARCO = '6f1c2a40-0000-4000-8000-000000000501';

const serieVacia = [
  { fecha: '2026-11-29', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-11-30', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-01', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-02', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-03', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-04', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-05', citas: 0, ingresos: '0.00', ocupacion: 0 },
];

const comparacionVacia = {
  citasActual: 0,
  citasAnterior: 0,
  ingresosActual: '0.00',
  ingresosAnterior: '0.00',
  ocupacionActual: 0,
  ocupacionAnterior: 0,
};

const sinCitas = {
  fecha: '2026-12-05',
  citas: { total: 0, completadas: 0, porAtender: 0, canceladas: 0, ausentes: 0 },
  ingresos: '0.00',
  ingresosEsperados: '0.00',
  ocupacion: 0,
  serieSemanal: serieVacia,
  comparacionSemanaAnterior: comparacionVacia,
  proximas: [],
  avisos: [],
};

const conCitas = {
  fecha: '2026-12-05',
  citas: { total: 3, completadas: 2, porAtender: 1, canceladas: 0, ausentes: 0 },
  ingresos: '25.00',
  ingresosEsperados: '40.00',
  ocupacion: 40,
  serieSemanal: [
    { fecha: '2026-11-29', citas: 2, ingresos: '20.00', ocupacion: 25 },
    { fecha: '2026-11-30', citas: 3, ingresos: '30.00', ocupacion: 35 },
    { fecha: '2026-12-01', citas: 1, ingresos: '10.00', ocupacion: 15 },
    { fecha: '2026-12-02', citas: 4, ingresos: '45.00', ocupacion: 50 },
    { fecha: '2026-12-03', citas: 2, ingresos: '22.00', ocupacion: 25 },
    { fecha: '2026-12-04', citas: 5, ingresos: '60.00', ocupacion: 65 },
    { fecha: '2026-12-05', citas: 3, ingresos: '25.00', ocupacion: 40 },
  ],
  comparacionSemanaAnterior: {
    citasActual: 20,
    citasAnterior: 15,
    ingresosActual: '212.00',
    ingresosAnterior: '180.00',
    ocupacionActual: 36,
    ocupacionAnterior: 30,
  },
  proximas: [
    {
      id: '6f1c2a40-0000-4000-8000-000000000801',
      estado: 'CONFIRMADA',
      // 20:30 UTC = 15:30 en Guayaquil (UTC-5).
      iniciaEn: '2026-12-05T20:30:00.000Z',
      terminaEn: '2026-12-05T21:00:00.000Z',
      pendienteDeCierre: false,
      cliente: { nombre: 'Luis Mora', telefono: null },
      servicio: { id: '6f1c2a40-0000-4000-8000-000000000601', nombre: 'Corte clásico' },
      barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco' },
    },
  ],
  avisos: [
    { tipo: 'INVITACION_PENDIENTE', cantidad: 1, nombre: 'Pedro', membresiaId: MEMBRESIA_INVITADA },
    { tipo: 'BARBERO_SIN_HORARIO', cantidad: 1, nombre: 'Marco' },
    { tipo: 'CITAS_SIN_CERRAR', cantidad: 2, nombre: 'Marco', barberoId: BARBERO_MARCO },
  ],
};

function abrir(ruta: string, config: unknown, resumen: unknown = sinCitas) {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}/configuracion`, () => json({ datos: config }));
  api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: resumen }));
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: false } }),
  );
  return { api, ...renderizarPanel(ruta) };
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

describe('Resumen (PNL-02, PNL-03)', () => {
  it('barbería nueva: el Resumen es la lista de pasos y solo el primer pendiente es rojo', async () => {
    abrir('/resumen', configuracion(['DATOS']));

    const lista = await screen.findByTestId('lista-configuracion');
    const barra = within(lista).getByRole('progressbar');
    expect(barra).toHaveAttribute('aria-valuenow', '1');
    expect(barra).toHaveAttribute('aria-valuemax', '6');
    expect(lista.querySelectorAll('[data-variant="default"]')).toHaveLength(1);
    expect(within(lista).getByRole('link', { name: 'Marcar ubicación' })).toHaveAttribute(
      'href',
      '/barberia#ubicacion',
    );
    expect(screen.queryByText('Aún no tienes citas hoy')).not.toBeInTheDocument();
    expect(screen.queryByText('Citas hoy')).not.toBeInTheDocument();
    expect(screen.queryByText('Cobrado hoy')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tarjeta-configuracion')).not.toBeInTheDocument();
  });

  it('muestra la lista si falla el Resumen de una barbería sin publicar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({ datos: configuracion(['DATOS']) }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () =>
      json({ error: { codigo: 'INTERNO' } }, 500),
    );
    renderizarPanel('/resumen');

    expect(await screen.findByTestId('lista-configuracion')).toBeInTheDocument();
  });

  it('muestra el error y permite reintentar si falla el Resumen de una barbería publicada', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({ datos: configuracion(['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'], true) }),
    );
    api.responder(
      `GET /barberias/${ID}/resumen`,
      () => json({ error: { codigo: 'INTERNO' } }, 500),
      () => json({ datos: sinCitas }),
    );
    renderizarPanel('/resumen');

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('No pudimos cargar tu panel.');
    expect(screen.queryByTestId('lista-configuracion')).not.toBeInTheDocument();
    fireEvent.click(within(error).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('button', { name: 'Ver horarios' })).toBeInTheDocument();
  });

  it('con una cita anterior a la serie semanal conserva el Resumen con la tarjeta de pasos', async () => {
    const { api } = abrir('/resumen', configuracion(['DATOS']));
    api.responder(`GET /barberias/${ID}/citas?desde=0100-01-01&hasta=9999-12-30&limite=1`, () =>
      json({
        datos: [{ id: 'cita-antigua' }],
        meta: { total: 1, pagina: 1, limite: 1 },
      }),
    );
    expect(await screen.findByTestId('tarjeta-configuracion')).toBeInTheDocument();
    expect(screen.queryByTestId('lista-configuracion')).not.toBeInTheDocument();
  });

  it('publicada y sin citas: Ver horarios lleva a /horarios', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const { enrutador } = abrir('/resumen', configuracion(todos, true));
    fireEvent.click(await screen.findByRole('button', { name: 'Ver horarios' }));
    expect(rutaActual(enrutador)).toBe('/horarios');
  });

  it('PNL-02, RN-37, T8.63: con citas muestra cobrado/esperado, comparativa semanal y gráfico SVG', async () => {
    abrir('/resumen', configuracion(['DATOS']), conCitas);

    expect(await screen.findByText('Citas hoy')).toBeInTheDocument();
    expect(screen.getByText('Cobrado hoy')).toBeInTheDocument();
    expect(screen.getByText('$25.00')).toBeInTheDocument();
    expect(screen.getByText('esperado $40.00')).toBeInTheDocument();
    expect(screen.getByText('40%')).toBeInTheDocument();
    expect(screen.getByText('Por atender')).toBeInTheDocument();
    expect(screen.queryByText('Aún no tienes citas hoy')).not.toBeInTheDocument();

    expect(await screen.findByText('15:30')).toBeInTheDocument();
    expect(screen.getByText('Luis Mora')).toBeInTheDocument();
    expect(screen.getByText('Corte clásico · Marco')).toBeInTheDocument();

    for (const etiqueta of ['Citas hoy', 'Cobrado hoy', 'Ocupación', 'Por atender']) {
      const tarjeta = screen.getByTestId(`metrica-${etiqueta}`);
      expect(tarjeta.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    }
    expect(screen.getByTestId('resumen-disposicion')).toHaveClass(
      'xl:grid-cols-[minmax(0,1fr)_22rem]',
    );

    const grafico = screen.getByTestId('grafico-semanal');
    expect(within(grafico).getByText('$212.00')).toBeInTheDocument();
    expect(within(grafico).getByText('+$32.00 vs. semana anterior')).toBeInTheDocument();
    expect(within(grafico).getByText('+5 vs. semana anterior')).toBeInTheDocument();
    const svg = within(grafico).getByRole('img', {
      name: 'Gráfico de Ingresos de los últimos 7 días',
    });
    expect(svg.querySelectorAll('rect')).toHaveLength(7);
    // T8.67: el gráfico ocupa todo el ancho de su tarjeta (sin viewBox fijo que lo encoja).
    expect(svg).toHaveAttribute('width', '100%');
    expect(svg).not.toHaveAttribute('viewBox');
    expect(svg).toHaveClass('w-full');

    fireEvent.click(screen.getByTestId('grafico-modo-citas'));
    expect(
      within(grafico).getByRole('img', { name: 'Gráfico de Citas de los últimos 7 días' }),
    ).toBeInTheDocument();
  });

  it('en Próximas muestra el día cuando la cita no es hoy ("Dom 6 · 09:15")', async () => {
    const conManana = {
      ...conCitas,
      proximas: [
        ...conCitas.proximas,
        {
          id: '6f1c2a40-0000-4000-8000-000000000802',
          estado: 'CONFIRMADA',
          // 14:15 UTC del 6 dic 2026 (domingo) = 09:15 en Guayaquil (UTC-5).
          iniciaEn: '2026-12-06T14:15:00.000Z',
          terminaEn: '2026-12-06T14:45:00.000Z',
          pendienteDeCierre: false,
          cliente: { nombre: 'Ana Vera', telefono: null },
          servicio: { id: '6f1c2a40-0000-4000-8000-000000000601', nombre: 'Barba' },
          barbero: { id: '6f1c2a40-0000-4000-8000-000000000501', nombreVisible: 'Marco' },
        },
      ],
    };
    abrir('/resumen', configuracion(['DATOS']), conManana);

    expect(await screen.findByText('15:30')).toBeInTheDocument();
    expect(screen.getByText('Dom 6 · 09:15')).toBeInTheDocument();
    expect(screen.getByText('Ana Vera')).toBeInTheDocument();
  });

  it('avisos (T8.63): Equipo y citas sin cerrar enlazan a su destino filtrado', async () => {
    abrir('/resumen', configuracion(['DATOS']), conCitas);

    const invitacion = await screen.findByRole('link', { name: /Invitación pendiente: Pedro/ });
    expect(invitacion).toHaveAttribute('href', `/equipo/${MEMBRESIA_INVITADA}`);
    expect(screen.getByRole('link', { name: /Marco no tiene horario propio/ })).toHaveAttribute(
      'href',
      '/equipo',
    );
    expect(screen.getByRole('link', { name: /2 citas sin cerrar de Marco/ })).toHaveAttribute(
      'href',
      `/agenda?vista=lista&barbero=${BARBERO_MARCO}`,
    );
  });

  it('una barbería ya publicada nunca muestra el aviso de publicación', async () => {
    abrir('/resumen', configuracion(['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'], true), conCitas);
    await screen.findByText('Citas hoy');
    expect(screen.queryByText('Tu barbería es visible')).not.toBeInTheDocument();
    expect(screen.queryByText('Tu barbería ya está publicada')).not.toBeInTheDocument();
  });

  it.each([
    { pausada: false, suspendida: false, titulo: 'Tu barbería ya está publicada' },
    { pausada: true, suspendida: false, titulo: 'Tu barbería está lista' },
    { pausada: false, suspendida: true, titulo: 'Tu barbería está lista' },
  ])(
    'avisa una vez al observar una publicación (pausa $pausada, suspensión $suspendida)',
    async ({ pausada, suspendida, titulo }) => {
      const api = conSesionGuardada(propietario);
      const ruta = `GET /barberias/${ID}/configuracion`;
      let publicada = false;
      api.responder(ruta, () =>
        json({
          datos: configuracion(publicada ? [...TODOS] : ['DATOS'], publicada, {
            visibleParaClientes: !pausada,
          }),
        }),
      );
      api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: sinCitas }));
      api.responder(`GET /barberias/${ID}/suscripcion`, () =>
        json({
          datos: {
            estado: suspendida ? 'SUSPENDIDA' : 'ACTIVA',
            graciaVenceEn: '2099-12-31T00:00:00.000Z',
          },
        }),
      );
      const panel = renderizarPanel('/configurar');
      await screen.findByTestId('lista-configuracion');
      publicada = true;
      await act(() =>
        panel.clienteConsultas.invalidateQueries({ queryKey: ['barberias', ID, 'configuracion'] }),
      );
      expect(await screen.findByText(titulo)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Ver mi enlace y QR' })).toHaveAttribute(
        'href',
        '/barberia#enlace-qr',
      );
      if (pausada || suspendida) {
        expect(screen.queryByText('Tus clientes ya pueden reservar.')).not.toBeInTheDocument();
      }
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
      panel.unmount();

      renderizarPanel('/configurar');
      await screen.findByTestId('lista-configuracion');
      expect(screen.queryByText(titulo)).not.toBeInTheDocument();
    },
  );
});

describe('Configura tu barbería (PNL-03, ADM-13)', () => {
  it('/configurar agrupa los pasos y ofrece destinos distintos con el id de la API', async () => {
    abrir('/configurar', configuracion(['DATOS', 'HORARIO', 'EQUIPO']));

    const publicar = await screen.findByRole('region', { name: 'Para publicar' });
    const recomendados = screen.getByRole('region', { name: 'Para atraer más clientes' });
    expect(within(publicar).getAllByRole('listitem')).toHaveLength(6);
    expect(within(recomendados).getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('3 de 6 listos')).toBeInTheDocument();
    expect(screen.queryByText('Requerido')).not.toBeInTheDocument();
    expect(screen.queryByText('Pendiente')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Editar Datos de la barbería' })).toHaveAttribute(
      'href',
      '/barberia#datos',
    );
    expect(screen.getByRole('link', { name: 'Editar Equipo' })).toHaveAttribute(
      'href',
      `/equipo/${MEMBRESIA_BARBERO}#servicios`,
    );
    expect(screen.getByRole('link', { name: 'Configurar horario' })).toHaveAttribute(
      'href',
      `/equipo/${MEMBRESIA_BARBERO}#horario`,
    );
    expect(screen.getByRole('link', { name: 'Marcar ubicación' })).toHaveAttribute(
      'href',
      '/barberia#ubicacion',
    );
    expect(screen.getByRole('link', { name: 'Subir portada' })).toHaveAttribute(
      'href',
      '/barberia#portada',
    );
  });

  it('dice quién tiene que aceptar la invitación y ofrece al dueño empezar a atender', async () => {
    const { api } = abrir('/configurar', configuracion(['DATOS']));
    api.responder(`GET /barberias/${ID}/personal?pagina=1&limite=50`, () =>
      json({
        datos: [
          {
            membresiaId: MEMBRESIA_INVITADA,
            rol: 'BARBERO',
            estado: 'INVITADO',
            usuario: { nombre: 'Carlos' },
          },
        ],
        meta: { total: 1, pagina: 1, limite: 50 },
      }),
    );
    expect(await screen.findByText('Invitaste a Carlos. Falta que acepte')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Yo también atiendo clientes' })).toHaveAttribute(
      'href',
      `/equipo/${corteFino.id}#atencion`,
    );
    expect(screen.getByRole('link', { name: 'Invitar barbero' })).toHaveAttribute(
      'href',
      '/equipo/invitar',
    );
  });

  it('cambiar de barbería no celebra una que ya estaba publicada', async () => {
    const otra = membresia('PROPIETARIO', 'Corte Norte', 2);
    const api = conSesionGuardada(perfilCon([corteFino, otra]));
    for (const [barberia, publicada] of [
      [corteFino, false],
      [otra, true],
    ] as const) {
      api.responder(`GET /barberias/${barberia.barberia.id}/configuracion`, () =>
        json({
          datos: configuracion(publicada ? [...TODOS] : ['DATOS'], publicada),
        }),
      );
      api.responder(`GET /barberias/${barberia.barberia.id}/resumen`, () =>
        json({ datos: sinCitas }),
      );
    }
    const { enrutador } = renderizarPanel('/elegir-barberia');
    fireEvent.click(await screen.findByRole('button', { name: 'Corte Fino' }));
    await screen.findByTestId('lista-configuracion');
    await act(() => enrutador.navigate('/elegir-barberia'));
    fireEvent.click(await screen.findByRole('button', { name: 'Corte Norte' }));
    await screen.findByRole('button', { name: 'Ver horarios' });
    expect(screen.queryByText('Tu barbería ya está publicada')).not.toBeInTheDocument();
    expect(screen.queryByText('Tu barbería está lista')).not.toBeInTheDocument();
  });

  it('la insignia del menú cuenta los pasos requeridos pendientes y se oculta en 0', async () => {
    const primera = abrir('/configurar', configuracion(['DATOS']));
    expect(
      await screen.findByRole('link', { name: 'Resumen, 5 pasos pendientes' }),
    ).toBeInTheDocument();
    primera.unmount();

    abrir('/configurar', configuracion(['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'], true));
    await screen.findByTestId('paso-DATOS');
    expect(screen.queryByRole('link', { name: /pasos? pendientes?/ })).not.toBeInTheDocument();
  });

  it('el estado de publicación se pide de nuevo al guardar un servicio', async () => {
    const api = conSesionGuardada(propietario);
    const claveConfig = `GET /barberias/${ID}/configuracion`;
    api.responder(
      claveConfig,
      () => json({ datos: configuracion(['DATOS']) }),
      () => json({ datos: configuracion(['DATOS', 'SERVICIOS']) }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: sinCitas }));
    api.responder(`GET /barberias/${ID}`, () => json({ datos: { id: ID, publicada: false } }));
    api.responder(`GET /barberias/${ID}/servicios`, () => json({ datos: [], meta: { total: 0 } }));
    api.responder(`POST /barberias/${ID}/servicios`, () =>
      json(
        {
          datos: {
            id: '6f1c2a40-0000-4000-8000-000000000601',
            nombre: 'Corte',
            descripcion: null,
            etiquetasEstilo: [],
            precio: '10.00',
            duracionMinutos: 30,
            activo: true,
          },
        },
        201,
      ),
    );
    renderizarPanel('/servicios/nuevo');

    await screen.findByRole('link', { name: 'Resumen, 5 pasos pendientes' });
    fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: 'Corte' } });
    fireEvent.change(screen.getByLabelText('Precio (USD)'), { target: { value: '10' } });
    fireEvent.change(screen.getByLabelText('Duración'), { target: { value: '30' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    expect(
      await screen.findByRole('link', { name: 'Resumen, 4 pasos pendientes' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Siguiente: Ubicación' })).toHaveAttribute(
      'href',
      '/barberia#ubicacion',
    );
    expect(api.solicitudes(claveConfig)).toHaveLength(2);
  });

  it('E4D.B (T10.8): muestra el aviso de clientes que no vuelven con contador incluso sin citas hoy y enlaza a /clientes-inactivos', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const { enrutador } = abrir('/resumen', configuracion(todos, true), {
      ...sinCitas,
      avisos: [{ tipo: 'CLIENTES_INACTIVOS', cantidad: 4 }],
    });

    const enlace = await screen.findByRole('link', { name: '4 clientes no vuelven hace tiempo' });
    expect(enlace).toHaveAttribute('href', '/clientes-inactivos');
    fireEvent.click(enlace);
    expect(rutaActual(enrutador)).toBe('/clientes-inactivos');
  });

  it('E4B.N (T8.55): conserva un botón primario con citas y bloqueos por aprobar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({ datos: configuracion(['DATOS']) }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: conCitas }));
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: false } }),
    );
    api.responder(`GET /barberias/${ID}/bloqueos`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 50, total: 2 } }),
    );
    renderizarPanel('/resumen');

    await screen.findByTestId('tarjeta-por-aprobar');
    const primarios = document.querySelectorAll('[data-slot="button"][data-variant="default"]');
    expect(primarios).toHaveLength(1);
    expect(primarios[0]).toHaveTextContent('Marcar ubicación');
  });
});
