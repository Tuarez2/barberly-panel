// Resumen nuevo "Resumen que decide" y Configura tu barbería (PNL-02, PNL-03, ADM-13, RN-37,
// D-156, T10.362, T10.363).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
const MEMBRESIA_INVITADA = '6f1c2a40-0000-4000-8000-000000000999';
const MEMBRESIA_BARBERO = '6f1c2a40-0000-4000-8000-000000000998';
const BARBERO_MARCO = '6f1c2a40-0000-4000-8000-000000000501';
const CITA_1 = '6f1c2a40-0000-4000-8000-000000000801';
const CITA_2 = '6f1c2a40-0000-4000-8000-000000000802';
const CITA_3 = '6f1c2a40-0000-4000-8000-000000000803';
const SERVICIO_CORTE = '6f1c2a40-0000-4000-8000-000000000601';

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
};

const sinCitas = {
  fecha: '2026-12-05',
  citas: { total: 0, completadas: 0, porAtender: 0, porCerrar: 0, canceladas: 0, ausentes: 0 },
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
  serieSemanal: serieVacia,
  comparacionSemanaAnterior: comparacionVacia,
  proximas: [],
  avisos: [],
};

const conCitas = {
  fecha: '2026-12-05',
  citas: { total: 14, completadas: 6, porAtender: 6, porCerrar: 1, canceladas: 1, ausentes: 1 },
  ingresos: '82.50',
  ingresosEsperados: '167.50',
  dinero: {
    anticiposCobrados: '30.00',
    cobradoEnLocal: '62.50',
    porCobrar: '75.00',
    esperado: '167.50',
  },
  ocupacion: 62,
  ocupacionMinutos: { reservados: 450, laborables: 720 },
  serieSemanal: [
    { fecha: '2026-11-29', citas: 2, ingresos: '20.00', ocupacion: 25 },
    { fecha: '2026-11-30', citas: 3, ingresos: '30.00', ocupacion: 35 },
    { fecha: '2026-12-01', citas: 1, ingresos: '10.00', ocupacion: 15 },
    { fecha: '2026-12-02', citas: 4, ingresos: '45.00', ocupacion: 50 },
    { fecha: '2026-12-03', citas: 2, ingresos: '22.00', ocupacion: 25 },
    { fecha: '2026-12-04', citas: 5, ingresos: '60.00', ocupacion: 65 },
    { fecha: '2026-12-05', citas: 13, ingresos: '82.50', ocupacion: 62 },
  ],
  comparacionSemanaAnterior: {
    citasActual: 20,
    citasAnterior: 15,
    ingresosActual: '320.00',
    ingresosAnterior: '275.00',
  },
  proximas: [
    {
      id: CITA_1,
      estado: 'CONFIRMADA',
      // 20:30 UTC = 15:30 en Guayaquil (UTC-5).
      iniciaEn: '2026-12-05T20:30:00.000Z',
      terminaEn: '2026-12-05T21:00:00.000Z',
      pendienteDeCierre: false,
      cliente: { nombre: 'Luis Mora', telefono: null },
      servicio: { id: SERVICIO_CORTE, nombre: 'Corte clásico' },
      barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco' },
      precioReserva: '18.00',
      anticipo: { estado: 'PAGADO', monto: '5.00', venceEn: null },
    },
  ],
  avisos: [
    { tipo: 'CLIENTES_INACTIVOS', cantidad: 4 },
    { tipo: 'INVITACION_PENDIENTE', cantidad: 1, nombre: 'Pedro', membresiaId: MEMBRESIA_INVITADA },
    { tipo: 'BARBERO_SIN_HORARIO', cantidad: 1, nombre: 'Marco', barberoId: BARBERO_MARCO },
    { tipo: 'CITAS_SIN_CERRAR', cantidad: 2, nombre: 'Marco', barberoId: BARBERO_MARCO },
    { tipo: 'CITAS_FUERA_DE_HORARIO', cantidad: 1 },
    { tipo: 'DEVOLUCIONES_PENDIENTES', cantidad: 2 },
  ],
};

function bloqueoPendiente(numero: number, motivo = 'Médico') {
  return {
    id: `6f1c2a40-0000-4000-8000-000000000b0${numero}`,
    barberoId: BARBERO_MARCO,
    iniciaEn: `2026-12-1${numero}T20:00:00.000Z`,
    terminaEn: `2026-12-1${numero}T21:00:00.000Z`,
    motivo,
    estado: 'PENDIENTE' as const,
  };
}

function abrir(ruta: string, config: unknown, resumen: unknown = sinCitas) {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}/configuracion`, () => json({ datos: config }));
  api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: resumen }));
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({
      datos: [
        {
          membresiaId: MEMBRESIA_BARBERO,
          rol: 'BARBERO',
          estado: 'ACTIVO',
          barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco', urlFoto: null },
        },
      ],
      meta: { pagina: 1, limite: 50, total: 1 },
    }),
  );
  api.responder(`GET /barberias/${ID}/bloqueos`, () =>
    json({ datos: [], meta: { pagina: 1, limite: 50, total: 0 } }),
  );
  return { api, ...renderizarPanel(ruta) };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Resumen que decide (D-156, T10.362, T10.363)', () => {
  it('barbería nueva sin publicar: muestra la lista de pasos, sin botón Nueva cita y con un solo botón rojo', async () => {
    abrir('/resumen', configuracion(['DATOS']));

    const lista = await screen.findByTestId('lista-configuracion');
    const barra = within(lista).getByRole('progressbar');
    expect(barra).toHaveAttribute('aria-valuenow', '1');
    expect(barra).toHaveAttribute('aria-valuemax', '6');
    expect(lista.querySelectorAll('[data-variant="default"]')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Nueva cita' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('tarjetas-resumen')).not.toBeInTheDocument();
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

  it('muestra el error y permite reintentar si falla la carga inicial de una barbería publicada', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({ datos: configuracion(['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'], true) }),
    );
    api.responder(
      `GET /barberias/${ID}/resumen`,
      () => json({ error: { codigo: 'INTERNO' } }, 500),
      () => json({ datos: sinCitas }),
    );
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
    );
    renderizarPanel('/resumen');

    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('No pudimos cargar tu panel.');
    fireEvent.click(within(error).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Hoy no tienes citas')).toBeInTheDocument();
  });

  it('día vacío publicado: mantiene las 3 tarjetas en ceros, Sin horario hoy, Hoy no tienes citas y siguiente cita si existe', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const conManana = {
      ...sinCitas,
      proximas: [
        {
          id: CITA_2,
          estado: 'CONFIRMADA',
          // Dom 6 dic 2026 09:15 en Guayaquil (UTC-5).
          iniciaEn: '2026-12-06T14:15:00.000Z',
          terminaEn: '2026-12-06T14:45:00.000Z',
          pendienteDeCierre: false,
          cliente: { nombre: 'Ana Vera', telefono: null },
          servicio: { id: SERVICIO_CORTE, nombre: 'Barba' },
          barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco' },
          precioReserva: '12.00',
          anticipo: null,
        },
      ],
    };
    abrir('/resumen', configuracion(todos, true), conManana);

    expect(await screen.findByText('Sábado 5 de diciembre')).toBeInTheDocument();
    expect(screen.getByTestId('metrica-citas')).toHaveTextContent('0');
    expect(screen.getByTestId('metrica-citas')).toHaveTextContent('0 atendidas · quedan 0');
    expect(screen.getByTestId('metrica-dinero')).toHaveTextContent('$0.00');
    expect(screen.getByTestId('metrica-ocupacion')).toHaveTextContent('Sin horario hoy');
    expect(screen.getByText('Hoy no tienes citas')).toBeInTheDocument();
    expect(screen.getByText('Dom 6 · 09:15')).toBeInTheDocument();
    expect(screen.getByText('Ana Vera')).toBeInTheDocument();
    expect(screen.queryByTestId('bloque-te-necesita')).not.toBeInTheDocument();
  });

  it('muestra las 4 cifras de dinero, citas con por cerrar/no vino, ocupación con horas, Próximas con anticipo pagado y Últimos 7 días', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    abrir('/resumen', configuracion(todos, true), conCitas);

    // Encabezado con saludo (solo primer nombre), fecha larga y botón rojo único "Nueva cita".
    expect(await screen.findByText('Sábado 5 de diciembre')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Hola, Ana' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nueva cita' })).toHaveAttribute(
      'href',
      '/agenda/citas/nueva',
    );

    // Tarjeta Citas de hoy: completadas (6) + ausentes (1) + porAtender (6) = 13;
    // 6 atendidas · quedan 5 (6 - 1 por cerrar); 1 por cerrar; 1 no vino.
    const tarjetaCitas = screen.getByTestId('metrica-citas');
    expect(tarjetaCitas).toHaveTextContent('13');
    expect(tarjetaCitas).toHaveTextContent('6 atendidas · quedan 5');
    expect(tarjetaCitas).toHaveTextContent('1 por cerrar');
    expect(tarjetaCitas).toHaveTextContent('1 no vino');
    expect(tarjetaCitas.innerHTML).not.toContain('mt-auto');

    // Tarjeta Dinero de hoy: más ancha en escritorio; cobrado = 30.00 + 62.50 = 92.50, de $167.50 esperados.
    expect(screen.getByTestId('tarjetas-resumen').className).toContain(
      'md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)]',
    );
    expect(within(tarjetaCitas).getByText('6 atendidas').className).toContain('whitespace-nowrap');
    expect(within(tarjetaCitas).getByText('quedan 5').className).toContain('whitespace-nowrap');
    const tarjetaDinero = screen.getByTestId('metrica-dinero');
    expect(tarjetaDinero).toHaveTextContent('$92.50');
    expect(tarjetaDinero).toHaveTextContent('de $167.50 esperados');
    expect(tarjetaDinero).toHaveTextContent('Anticipos cobrados');
    expect(tarjetaDinero).toHaveTextContent('$30.00');
    expect(tarjetaDinero).toHaveTextContent('Cobrado en el local');
    expect(tarjetaDinero).toHaveTextContent('$62.50');
    expect(tarjetaDinero).toHaveTextContent('Por cobrar');
    expect(tarjetaDinero).toHaveTextContent('$75.00');
    expect(tarjetaDinero).toHaveTextContent('De las citas de hoy');

    // Tarjeta Ocupación: 62 % y 7 h 30 min de 12 h, sin hueco mt-auto.
    const tarjetaOcupacion = screen.getByTestId('metrica-ocupacion');
    expect(tarjetaOcupacion).toHaveTextContent('62 %');
    expect(tarjetaOcupacion).toHaveTextContent('7 h 30 min de 12 h');
    expect(tarjetaOcupacion.innerHTML).not.toContain('mt-auto');

    // Próximas citas: hora, cliente, servicio · barbero, precio, Confirmada + Anticipo pagado.
    const proximas = screen.getByTestId('bloque-proximas');
    expect(proximas).toHaveTextContent('15:30');
    expect(proximas).toHaveTextContent('Luis Mora');
    expect(proximas).toHaveTextContent('Corte clásico · Marco');
    expect(proximas).toHaveTextContent('$18.00');
    expect(proximas).toHaveTextContent('Confirmada');
    expect(proximas).toHaveTextContent('Anticipo pagado');
    expect(within(proximas).getByRole('link')).toHaveAttribute(
      'href',
      `/agenda/citas/${CITA_1}?vista=dia&fecha=2026-12-05&desde=resumen`,
    );

    // Últimos 7 días: frase comparativa, controles adaptables sin overflow-hidden, barra Hoy con cobrado arriba
    // y detalle cobrado/esperado al pasar el ratón o con lector de pantalla.
    expect(screen.getByTestId('controles-semana').className).toContain('flex-wrap');
    const grafico = screen.getByTestId('grafico-semanal');
    expect(grafico.className).not.toContain('overflow-hidden');
    expect(screen.getByTestId('frase-comparativa-semana')).toHaveTextContent(
      'Llevas $320, $45 más que la semana pasada a esta hora',
    );
    expect(within(grafico).getByText('Hoy')).toBeInTheDocument();
    expect(within(grafico).getByTestId('barra-hoy-esperado')).toBeInTheDocument();
    expect(within(grafico).getByTestId('barra-hoy-real')).toBeInTheDocument();
    expect(within(grafico).getByTestId('etiqueta-valor-hoy')).toHaveTextContent('$93');
    const columnaHoy = within(grafico).getByTestId('columna-hoy');
    expect(columnaHoy).toHaveAttribute('aria-label', 'Hoy: Cobrado $92.50 · esperado $167.50');
    expect(columnaHoy.querySelector('title')).toHaveTextContent(
      'Cobrado $92.50 · esperado $167.50',
    );
    expect(screen.getByRole('link', { name: 'Ver estadísticas' })).toHaveAttribute(
      'href',
      '/estadisticas',
    );

    // Cambiar a Citas desliza el fondo, muestra la frase y la barra de Hoy muestra atendidas/esperadas.
    fireEvent.click(screen.getByTestId('grafico-modo-citas'));
    expect(screen.getByTestId('fondo-deslizante-semana')).toHaveStyle({
      transform: 'translateX(100%)',
    });
    expect(screen.getByTestId('frase-comparativa-semana')).toHaveTextContent(
      'Llevas 20 citas, 5 más que la semana pasada a esta hora',
    );
    expect(within(grafico).getByTestId('etiqueta-valor-hoy')).toHaveTextContent('7');
    expect(within(grafico).getByTestId('columna-hoy')).toHaveAttribute(
      'aria-label',
      'Hoy: Atendidas 7 · esperadas 13',
    );
    expect(within(grafico).getByTestId('columna-hoy').querySelector('title')).toHaveTextContent(
      'Atendidas 7 · esperadas 13',
    );
  });

  it('Últimos 7 días: una baja usa texto neutro (sin color rojo de error)', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    abrir('/resumen', configuracion(todos, true), {
      ...conCitas,
      comparacionSemanaAnterior: {
        citasActual: 10,
        citasAnterior: 14,
        ingresosActual: '150.00',
        ingresosAnterior: '200.00',
      },
    });

    const frase = await screen.findByTestId('frase-comparativa-semana');
    expect(frase).toHaveTextContent('Llevas $150, $50 menos que la semana pasada a esta hora');
    expect(frase.className).toContain('text-texto-secundario');
    expect(frase.className).not.toContain('text-error');
  });

  it('Te necesita ordena los avisos por urgencia, limita bloqueos a 3 con Ver los N y mantiene un único botón rojo en todo el Resumen', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const bloqueos = [
      bloqueoPendiente(1, 'Médico'),
      bloqueoPendiente(2, 'Trámite'),
      bloqueoPendiente(3, 'Viaje'),
      bloqueoPendiente(4, 'Familia'),
    ];
    const { api } = abrir(
      '/resumen',
      configuracion(todos, true, { visibleParaClientes: false }),
      conCitas,
    );
    api.responder(`GET /barberias/${ID}/bloqueos`, () =>
      json({ datos: bloqueos, meta: { pagina: 1, limite: 50, total: 4 } }),
    );

    const bloque = await screen.findByTestId('bloque-te-necesita');
    expect(within(bloque).getAllByRole('button', { name: /^Aprobar el bloqueo/ })).toHaveLength(3);
    expect(within(bloque).getByRole('link', { name: 'Ver los 4' })).toHaveAttribute(
      'href',
      '/horarios/cierres',
    );

    // Orden de avisos por urgencia: devoluciones -> fuera de horario -> sin cerrar -> barbero sin horario -> invitación -> clientes por recuperar.
    const enlacesAvisos = within(bloque)
      .getAllByRole('link')
      .filter((a) => a.getAttribute('href') !== '/horarios/cierres');
    expect(enlacesAvisos.map((a) => a.getAttribute('href'))).toEqual([
      '/devoluciones',
      '/horarios',
      `/agenda?vista=lista&barbero=${BARBERO_MARCO}`,
      `/horarios?barbero=${BARBERO_MARCO}`,
      `/equipo/${MEMBRESIA_INVITADA}`,
      '/clientes-inactivos',
    ]);

    // Un solo botón rojo (variant="default") en toda la pantalla: "Nueva cita".
    const primarios = document.querySelectorAll('[data-slot="button"][data-variant="default"]');
    expect(primarios).toHaveLength(1);
    expect(primarios[0]).toHaveTextContent('Nueva cita');
  });

  it('Te necesita: aprobar bloqueo evita doble toque, muestra check, pliega la fila, enfoca el siguiente botón y maneja 409 resuelto en otra pestaña', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const b1 = bloqueoPendiente(1, 'Médico');
    const b2 = bloqueoPendiente(2, 'Trámite');
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({ datos: configuracion(todos, true) }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: sinCitas }));
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({
        datos: [
          {
            membresiaId: MEMBRESIA_BARBERO,
            rol: 'BARBERO',
            estado: 'ACTIVO',
            barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco', urlFoto: null },
          },
        ],
        meta: { pagina: 1, limite: 50, total: 1 },
      }),
    );
    api.responder(
      `GET /barberias/${ID}/bloqueos`,
      () => json({ datos: [b1, b2], meta: { pagina: 1, limite: 50, total: 2 } }),
      () => json({ datos: [b2], meta: { pagina: 1, limite: 50, total: 1 } }),
      () => json({ datos: [], meta: { pagina: 1, limite: 50, total: 0 } }),
    );
    let resolverAprobar: (r: Response) => void = () => undefined;
    api.responder(
      `POST /barberias/${ID}/bloqueos/${b1.id}/aprobar`,
      () =>
        new Promise<Response>((resolve) => {
          resolverAprobar = resolve;
        }),
    );
    api.responder(`POST /barberias/${ID}/bloqueos/${b2.id}/aprobar`, () =>
      errorApi('TRANSICION_INVALIDA', 409),
    );

    renderizarPanel('/resumen');

    const bloque = await screen.findByTestId('bloque-te-necesita');
    const boton1 = within(bloque).getAllByRole('button', { name: /^Aprobar el bloqueo/ })[0]!;
    fireEvent.click(boton1);
    await waitFor(() =>
      expect(api.solicitudes(`POST /barberias/${ID}/bloqueos/${b1.id}/aprobar`)).toHaveLength(1),
    );
    fireEvent.click(boton1); // doble toque bloqueado mientras está en curso
    expect(api.solicitudes(`POST /barberias/${ID}/bloqueos/${b1.id}/aprobar`)).toHaveLength(1);

    resolverAprobar(json({ datos: { ...b1, estado: 'APROBADO' } }));
    const fila1 = bloque.querySelector<HTMLElement>(`[data-bloqueo-id="${b1.id}"]`)!;
    expect(await within(fila1).findByTestId('check-bloqueo-resuelto')).toBeInTheDocument();
    expect(await screen.findByText('Aprobamos el bloqueo.')).toBeInTheDocument();

    // Aunque la recarga ya devolvió [b2], b1 sigue montada hasta plegarse y luego el foco pasa a b2.
    await waitFor(() =>
      expect(api.solicitudes(`GET /barberias/${ID}/bloqueos`).length).toBeGreaterThanOrEqual(2),
    );
    await waitFor(() => expect(fila1).toHaveAttribute('data-plegando', 'true'), { timeout: 1000 });
    await waitFor(
      () => expect(bloque.querySelector(`[data-bloqueo-id="${b1.id}"]`)).not.toBeInTheDocument(),
      { timeout: 1500 },
    );

    const boton2 = within(bloque).getByRole('button', { name: /^Aprobar el bloqueo/ });
    expect(document.activeElement).toBe(boton2);

    // Si b2 ya fue resuelto en otra pestaña (409), muestra mensaje y actualiza la lista.
    fireEvent.click(boton2);
    expect(
      await screen.findByText('Ese bloqueo ya no espera aprobación. Actualizamos la lista.'),
    ).toBeInTheDocument();
  });

  it('Te necesita: rechazar bloqueo mantiene check, aviso, pliegue y foco en el siguiente aunque la recarga ya no lo traiga', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const b1 = bloqueoPendiente(1, 'Médico');
    const b2 = bloqueoPendiente(2, 'Trámite');
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({ datos: configuracion(todos, true) }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () => json({ datos: sinCitas }));
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true, horarios: [] } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () =>
      json({
        datos: [
          {
            membresiaId: MEMBRESIA_BARBERO,
            rol: 'BARBERO',
            estado: 'ACTIVO',
            barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco', urlFoto: null },
          },
        ],
        meta: { pagina: 1, limite: 50, total: 1 },
      }),
    );
    api.responder(
      `GET /barberias/${ID}/bloqueos`,
      () => json({ datos: [b1, b2], meta: { pagina: 1, limite: 50, total: 2 } }),
      () => json({ datos: [b2], meta: { pagina: 1, limite: 50, total: 1 } }),
    );
    api.responder(
      `POST /barberias/${ID}/bloqueos/${b1.id}/rechazar`,
      () => new Response(null, { status: 204 }),
    );

    renderizarPanel('/resumen');

    const bloque = await screen.findByTestId('bloque-te-necesita');
    const fila1 = bloque.querySelector<HTMLElement>(`[data-bloqueo-id="${b1.id}"]`)!;
    fireEvent.click(within(fila1).getByRole('button', { name: /^Rechazar el bloqueo/ }));
    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Rechazar bloqueo' }));

    expect(await within(fila1).findByTestId('check-bloqueo-resuelto')).toBeInTheDocument();
    expect(
      await screen.findByText('Rechazamos el bloqueo y le avisamos al barbero.'),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.solicitudes(`GET /barberias/${ID}/bloqueos`).length).toBeGreaterThanOrEqual(2),
    );
    await waitFor(() => expect(fila1).toHaveAttribute('data-plegando', 'true'), { timeout: 1000 });
    await waitFor(
      () => expect(bloque.querySelector(`[data-bloqueo-id="${b1.id}"]`)).not.toBeInTheDocument(),
      { timeout: 1500 },
    );

    const fila2 = bloque.querySelector<HTMLElement>(`[data-bloqueo-id="${b2.id}"]`)!;
    expect(document.activeElement).toBe(
      within(fila2).getByRole('button', { name: /^Aprobar el bloqueo/ }),
    );
  });

  it('Citas de hoy usa completadas + ausentes + porAtender (excluye anticipos vencidos) y la misma cifra en Próximas y barra de Hoy', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    // total: 10, canceladas: 1 -> total - canceladas sería 9, pero hay 1 anticipo vencido;
    // completadas (4) + ausentes (1) + porAtender (3) = 8.
    const conAnticipoVencido = {
      ...conCitas,
      citas: { total: 10, completadas: 4, porAtender: 3, porCerrar: 0, canceladas: 1, ausentes: 1 },
    };
    const primera = abrir('/resumen', configuracion(todos, true), conAnticipoVencido);

    const tarjeta = await screen.findByTestId('metrica-citas');
    expect(tarjeta).toHaveTextContent('8');
    expect(tarjeta).toHaveTextContent('4 atendidas · quedan 3');
    expect(tarjeta).toHaveTextContent('1 no vino');

    fireEvent.click(screen.getByTestId('grafico-modo-citas'));
    expect(screen.getByTestId('columna-hoy')).toHaveAttribute(
      'aria-label',
      'Hoy: Atendidas 5 · esperadas 8',
    );
    primera.unmount();

    // Si solo hubo una cita con anticipo vencido (0 vigentes), Próximas dice "Hoy no tienes citas".
    const soloVencida = {
      ...sinCitas,
      citas: { total: 2, completadas: 0, porAtender: 0, porCerrar: 0, canceladas: 1, ausentes: 0 },
    };
    abrir('/resumen', configuracion(todos, true), soloVencida);
    expect(await screen.findByTestId('metrica-citas')).toHaveTextContent('0');
    expect(screen.getByText('Hoy no tienes citas')).toBeInTheDocument();
  });

  it('Próximas: anticipo pendiente se recalcula con reloj local, nunca dice 0 min, al vencer dice Anticipo vencido y refresca una sola vez', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const baseMs = Date.parse('2026-12-05T15:00:00.000Z');
    vi.setSystemTime(baseMs);

    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const venceEn = new Date(baseMs + 70_000).toISOString(); // 1 min 10 s -> "vence en 2 min"
    const resumenPendiente = {
      ...sinCitas,
      citas: { total: 1, completadas: 0, porAtender: 1, porCerrar: 0, canceladas: 0, ausentes: 0 },
      proximas: [
        {
          id: CITA_3,
          estado: 'PENDIENTE',
          iniciaEn: '2026-12-05T18:00:00.000Z',
          terminaEn: '2026-12-05T18:30:00.000Z',
          pendienteDeCierre: false,
          cliente: { nombre: 'Carlos Ruíz', telefono: null },
          servicio: { id: SERVICIO_CORTE, nombre: 'Barba' },
          barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco' },
          precioReserva: '15.00',
          anticipo: { estado: 'PENDIENTE', monto: '5.00', venceEn },
        },
      ],
    };
    const { api } = abrir('/resumen', configuracion(todos, true), resumenPendiente);

    expect(await screen.findByText('Falta el anticipo · vence en 2 min')).toBeInTheDocument();
    expect(api.solicitudes(`GET /barberias/${ID}/resumen`)).toHaveLength(1);

    // Avanzar 40 s -> quedan 30 s -> "vence en 1 min" (nunca 0 min).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(screen.getByText('Falta el anticipo · vence en 1 min')).toBeInTheDocument();
    expect(screen.queryByText(/vence en 0 min/)).not.toBeInTheDocument();

    // Avanzar 40 s más -> ya venció -> "Anticipo vencido" y dispara refresco (sin bucle al avanzar más).
    const llamadasAntesVencer = api.solicitudes(`GET /barberias/${ID}/resumen`).length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(40_000);
    });
    expect(screen.getByText('Anticipo vencido')).toBeInTheDocument();
    await waitFor(() =>
      expect(api.solicitudes(`GET /barberias/${ID}/resumen`).length).toBeGreaterThan(
        llamadasAntesVencer,
      ),
    );
  });

  it('actualización fallida con datos conserva la vista en red y en 500, desaparece al recuperarse y NO conserva ante 403/404', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(Date.parse('2026-12-05T16:45:00.000Z')); // 11:45 en Guayaquil

    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const { api } = abrir('/resumen', configuracion(todos, true), conCitas);
    api.responder(
      `GET /barberias/${ID}/resumen`,
      () => json({ datos: conCitas }),
      () => sinRed(),
      () => json({ error: { codigo: 'INTERNO' } }, 500),
      () => json({ datos: conCitas }),
      () => errorApi('NO_ENCONTRADO', 404),
    );

    await screen.findByTestId('metrica-dinero');

    // 1) Fallo de red -> conserva datos y muestra "Sin conexión · datos de las 11:45".
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(await screen.findByTestId('aviso-actualizacion-fallida')).toHaveTextContent(
      'Sin conexión · datos de las 11:45',
    );
    expect(screen.getByTestId('metrica-dinero')).toBeInTheDocument();

    // 2) Fallo 500 -> conserva datos y muestra "No pudimos actualizar · datos de las 11:45".
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(await screen.findByTestId('aviso-actualizacion-fallida')).toHaveTextContent(
      'No pudimos actualizar · datos de las 11:45',
    );

    // 3) Se recupera -> el aviso desaparece.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    await waitFor(() =>
      expect(screen.queryByTestId('aviso-actualizacion-fallida')).not.toBeInTheDocument(),
    );

    // 4) Error 404 (barbería cerrada/transferida) -> NO conserva los datos.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar tu panel.');
    expect(screen.queryByTestId('metrica-dinero')).not.toBeInTheDocument();
  });

  it('cita nueva en Próximas se resalta una sola vez en actualización y nunca en la primera carga', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const citaNueva = {
      id: CITA_2,
      estado: 'CONFIRMADA',
      iniciaEn: '2026-12-05T21:00:00.000Z',
      terminaEn: '2026-12-05T21:30:00.000Z',
      pendienteDeCierre: false,
      cliente: { nombre: 'Diego Luna', telefono: null },
      servicio: { id: SERVICIO_CORTE, nombre: 'Barba' },
      barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco' },
      precioReserva: '12.00',
      anticipo: null,
    };
    const { api } = abrir('/resumen', configuracion(todos, true), conCitas);
    api.responder(
      `GET /barberias/${ID}/resumen`,
      () => json({ datos: conCitas }),
      () => json({ datos: { ...conCitas, proximas: [...conCitas.proximas, citaNueva] } }),
    );

    const bloque = await screen.findByTestId('bloque-proximas');
    // En la primera carga ninguna cita se resalta.
    expect(bloque.querySelectorAll('[data-nueva="true"]')).toHaveLength(0);

    // Al llegar una actualización con CITA_2 nueva, se resalta solo CITA_2.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30_000);
    });
    await screen.findByText('Diego Luna');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    const filaNueva = screen.getByText('Diego Luna').closest('li');
    expect(filaNueva).toHaveAttribute('data-nueva', 'true');
    expect(screen.getByText('Luis Mora').closest('li')).not.toHaveAttribute('data-nueva', 'true');

    // Al terminar el resalte, no se repite.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1300);
    });
    expect(filaNueva).not.toHaveAttribute('data-nueva', 'true');
  });

  it('abrir cita desde Próximas y cerrarla vuelve al Resumen con foco en la fila y sin bucle en Atrás; desde inválido vuelve a Agenda', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const { api, enrutador } = abrir('/resumen', configuracion(todos, true), conCitas);
    api.responder(`GET /barberias/${ID}/agenda`, () =>
      json({ datos: { dias: [{ fecha: '2026-12-05', citas: [] }] } }),
    );
    api.responder(`GET /citas/${CITA_1}`, () =>
      json({
        datos: {
          id: CITA_1,
          barberiaId: ID,
          estado: 'CONFIRMADA',
          iniciaEn: '2026-12-05T20:30:00.000Z',
          terminaEn: '2026-12-05T21:00:00.000Z',
          precioReserva: '18.00',
          pendienteDeCierre: false,
          notas: null,
          canceladaEn: null,
          motivoCancelacion: null,
          fotoReferenciaUrl: null,
          estiloReferencia: null,
          cliente: { nombre: 'Luis Mora', telefono: null },
          servicio: {
            id: SERVICIO_CORTE,
            nombre: 'Corte clásico',
            duracionMinutos: 30,
            precio: '18.00',
          },
          barbero: { id: BARBERO_MARCO, nombreVisible: 'Marco', urlFoto: null },
          pagos: [],
        },
      }),
    );

    const enlaceCita = await screen.findByRole('link', { name: /Luis Mora/ });
    fireEvent.click(enlaceCita);

    await screen.findByRole('dialog');
    expect(rutaActual(enrutador)).toBe(`/agenda/citas/${CITA_1}`);

    // Cerrar el panel lateral vuelve al Resumen y enfoca la fila tras cargar.
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/resumen'));
    await waitFor(() =>
      expect(document.activeElement).toBe(document.querySelector(`[data-cita-id="${CITA_1}"]`)),
    );

    // Abrir con ?desde=otro (valor no permitido) debe volver a /agenda, no a /resumen.
    await act(() =>
      enrutador.navigate(`/agenda/citas/${CITA_1}?vista=dia&fecha=2026-12-05&desde=otro`),
    );
    await screen.findByRole('dialog');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/agenda'));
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

  it('una barbería ya publicada nunca muestra el aviso de publicación', async () => {
    abrir('/resumen', configuracion(['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'], true), conCitas);
    await screen.findByTestId('metrica-citas');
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
      api.responder(`GET /barberias/${barberia.barberia.id}`, () =>
        json({
          datos: {
            id: barberia.barberia.id,
            zonaHoraria: 'America/Guayaquil',
            publicada,
          },
        }),
      );
    }
    const { enrutador } = renderizarPanel('/elegir-barberia');
    fireEvent.click(await screen.findByRole('button', { name: 'Corte Fino' }));
    await screen.findByTestId('lista-configuracion');
    await act(() => enrutador.navigate('/elegir-barberia'));
    fireEvent.click(await screen.findByRole('button', { name: 'Corte Norte' }));
    await screen.findByText('Hoy no tienes citas');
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
            id: SERVICIO_CORTE,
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

  it('E4D.B (T10.8): muestra el aviso de clientes por recuperar incluso sin citas hoy y enlaza a /clientes-inactivos', async () => {
    const todos = ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'];
    const { enrutador } = abrir('/resumen', configuracion(todos, true), {
      ...sinCitas,
      avisos: [{ tipo: 'CLIENTES_INACTIVOS', cantidad: 4 }],
    });

    const enlace = await screen.findByRole('link', { name: '4 clientes por recuperar' });
    expect(enlace).toHaveAttribute('href', '/clientes-inactivos');
    fireEvent.click(enlace);
    expect(rutaActual(enrutador)).toBe('/clientes-inactivos');
  });
});
