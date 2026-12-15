// E5.C, T6.4 (EST-01 a EST-03, HU-EST-01, RN-38, D-85): página /estadisticas del panel.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DemandaEstadisticas, ElementoPersonal, Estadisticas } from '@/api/contrato';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

import { errorRango, etiquetaRango, textoDelta } from './estadisticas-utilidades';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const RUTA = `GET /barberias/${ID}/estadisticas`;
const CARLOS = '33333333-3333-4333-8333-333333333331';
const LUIS = '33333333-3333-4333-8333-333333333332';
const SERVICIO_CORTE = '22222222-2222-4222-8222-222222222221';
const SERVICIO_BARBA = '22222222-2222-4222-8222-222222222222';

function dias(desde: number, hasta: number, mes = '2026-12') {
  return Array.from({ length: hasta - desde + 1 }, (_, i) => {
    const dia = String(desde + i).padStart(2, '0');
    return {
      fecha: `${mes}-${dia}`,
      total: dia === '05' ? '30.00' : dia === '09' ? '35.00' : '0.00',
    };
  });
}

// HU-EST-01: Carlos 30.00 + 20.00 y Luis 15.00 en diciembre.
const MES: Estadisticas = {
  periodo: {
    periodo: 'mes',
    desde: '2026-12-01',
    hasta: '2026-12-16',
    anteriorDesde: '2026-11-01',
    anteriorHasta: '2026-11-16',
    zonaHoraria: 'America/Guayaquil',
    barberoId: null,
  },
  tarjetas: {
    ingresos: { actual: '65.00', anterior: '40.00', variacion: 62.5 },
    citas: { actual: 3, anterior: 1, variacion: 200 },
    ocupacion: { actual: 18.8, anterior: 21.8, variacion: -13.8 },
    ticketPromedio: { actual: '21.67', anterior: '40.00', variacion: -45.8 },
  },
  ingresos: {
    total: '65.00',
    porBarbero: [
      { barberoId: CARLOS, nombreVisible: 'Carlos', total: '50.00' },
      { barberoId: LUIS, nombreVisible: 'Luis', total: '15.00' },
    ],
    porDia: dias(1, 16),
    porMetodo: [
      { metodo: 'EFECTIVO', total: '45.00' },
      { metodo: 'TRANSFERENCIA', total: '15.00' },
      { metodo: 'DEUNA', total: '5.00' },
      { metodo: 'TARJETA', total: '0.00' },
    ],
  },
};

const SEMANA: Estadisticas = {
  ...MES,
  periodo: {
    ...MES.periodo,
    periodo: 'semana',
    desde: '2026-12-14',
    hasta: '2026-12-16',
    anteriorDesde: '2026-12-07',
    anteriorHasta: '2026-12-09',
  },
  tarjetas: {
    ingresos: { actual: '0.00', anterior: '0.00', variacion: null },
    citas: { actual: 0, anterior: 0, variacion: null },
    ocupacion: { actual: 0, anterior: 0, variacion: null },
    ticketPromedio: { actual: '0.00', anterior: '0.00', variacion: null },
  },
  ingresos: {
    total: '0.00',
    porBarbero: [],
    porDia: dias(14, 16).map((dia) => ({ ...dia, total: '0.00' })),
    porMetodo: MES.ingresos.porMetodo.map((fila) => ({ ...fila, total: '0.00' })),
  },
};

// HU-EST-02: 3 citas el martes a las 10:00 y 1 a las 15:00.
const DEMANDA: DemandaEstadisticas = {
  periodo: MES.periodo,
  ocupacion: {
    total: 18.8,
    porBarbero: [
      {
        barberoId: CARLOS,
        nombreVisible: 'Carlos',
        ocupacion: 25,
        minutosReservados: 150,
        minutosDisponibles: 600,
      },
      {
        barberoId: LUIS,
        nombreVisible: 'Luis',
        ocupacion: 12.5,
        minutosReservados: 75,
        minutosDisponibles: 600,
      },
    ],
  },
  mapaCalor: [
    { diaSemana: 2, hora: 10, citas: 3 },
    { diaSemana: 2, hora: 15, citas: 1 },
  ],
  cancelaciones: { total: 3, porCliente: 1, porPersonal: 1, porSistema: 1 },
  ausencias: 2,
  servicios: {
    masSolicitados: [
      { servicioId: SERVICIO_CORTE, nombre: 'Corte clásico', citas: 2 },
      { servicioId: SERVICIO_BARBA, nombre: 'Barba', citas: 1 },
    ],
    masIngresos: [
      { servicioId: SERVICIO_BARBA, nombre: 'Barba', total: '20.00' },
      { servicioId: SERVICIO_CORTE, nombre: 'Corte clásico', total: '16.00' },
    ],
  },
  asesor: {
    consultas: 4,
    conReserva: 2,
    conversion: 50,
    cortesMasRecomendados: [{ servicioId: SERVICIO_CORTE, nombre: 'Corte clásico', veces: 3 }],
  },
  clientes: { total: 3, nuevos: 1, frecuentes: 1, recurrentes: 1, sinVisitas45: 4 },
};

function miembro(id: string, nombre: string, estado: 'ACTIVO' | 'INACTIVO'): ElementoPersonal {
  return {
    membresiaId: `44444444-4444-4444-8444-${id.slice(-12)}`,
    rol: 'BARBERO',
    estado,
    usuario: { nombre, correo: `${nombre.toLowerCase()}@correo.com` },
    barbero: {
      id,
      nombreVisible: nombre,
      urlFoto: null,
      puedeEditarHorario: false,
      servicios: [],
    },
    citasFuturas: 0,
  };
}

function configurarBase() {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}/configuracion`, () =>
    json({
      datos: { publicada: true, activo: true, progreso: { completos: 4, total: 4 }, pasos: [] },
    }),
  );
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, nombre: 'Corte Fino', zonaHoraria: 'America/Guayaquil' } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({
      datos: [
        miembro(CARLOS, 'Carlos', 'ACTIVO'),
        miembro(LUIS, 'Luis', 'ACTIVO'),
        miembro('33333333-3333-4333-8333-333333333339', 'Pedro', 'INACTIVO'),
      ],
      meta: { pagina: 1, limite: 50, total: 3 },
    }),
  );
  api.responder(`GET /barberias/${ID}/estadisticas/demanda`, () => json({ datos: DEMANDA }));
  api.responder(`GET /barberias/${ID}/estadisticas/resumen-semanal`, () => json({ datos: null }));
  return api;
}

const esEstadisticas = (url: unknown) => new URL(String(url)).pathname.endsWith('/estadisticas');

const consultaDe = (api: ReturnType<typeof configurarBase>, indice: number) =>
  new URL(String(api.fetch.mock.calls.filter(([url]) => esEstadisticas(url))[indice]?.[0]))
    .searchParams;

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Estadísticas (E5.C, T6.4)', () => {
  it('HU-EST-01: tarjetas con variación, ingresos por barbero, método y día; enlace en el menú', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));

    renderizarPanel('/estadisticas');

    const ingresos = await screen.findByTestId('tarjeta-ingresos');
    expect(screen.getByRole('heading', { level: 1, name: 'Estadísticas' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Estadísticas' })).toHaveAttribute(
      'href',
      '/estadisticas',
    );
    expect(consultaDe(api, 0).get('periodo')).toBe('mes');

    expect(within(ingresos).getByText('$65.00')).toBeInTheDocument();
    expect(within(ingresos).getByText('+62.5 % vs. noviembre')).toHaveClass('text-exito');
    expect(
      within(screen.getByTestId('tarjeta-citas')).getByText('+200 % vs. noviembre'),
    ).toBeInTheDocument();
    // Ocupación en puntos y ticket en dólares (no la variación relativa).
    expect(
      within(screen.getByTestId('tarjeta-ocupacion')).getByText('-3 puntos vs. noviembre'),
    ).toHaveClass('text-error');
    expect(
      within(screen.getByTestId('tarjeta-ticket')).getByText('-$18.33 vs. noviembre'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('periodo-actual')).toHaveTextContent(
      '1 al 16 de diciembre · comparado con 1 al 16 de noviembre',
    );

    const porBarbero = screen.getByTestId('seccion-por-barbero');
    expect(within(porBarbero).getByText('Total: $65.00')).toBeInTheDocument();
    expect(within(screen.getByTestId(`barra-${CARLOS}`)).getByText('$50.00')).toBeInTheDocument();
    expect(within(screen.getByTestId(`barra-${LUIS}`)).getByText('$15.00')).toBeInTheDocument();
    expect(within(screen.getByTestId('barra-DEUNA')).getByText('DeUna')).toBeInTheDocument();
    expect(within(screen.getByTestId('barra-TARJETA')).getByText('$0.00')).toBeInTheDocument();

    expect(screen.getByText('Día más alto: mié 9, $35.00')).toBeInTheDocument();
    const grafico = screen.getByRole('img', { name: 'Ingresos por día del periodo' });
    expect(grafico.querySelectorAll('title')).toHaveLength(16);
    expect(within(grafico).getByText('mar 1 de diciembre: $0.00')).toBeInTheDocument();
  });

  it('filtros: periodo y barbero van a la consulta; un barbero inactivo no tiene chip', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));
    api.responder(`${RUTA}?periodo=semana`, () => json({ datos: SEMANA }));

    const { enrutador } = renderizarPanel('/estadisticas');
    await screen.findByTestId('tarjeta-ingresos');

    fireEvent.click(screen.getByTestId('periodo-semana'));
    await waitFor(() =>
      expect(within(screen.getByTestId('tarjeta-ingresos')).getByText('$0.00')).toBeInTheDocument(),
    );
    expect(enrutador.state.location.search).toBe('?periodo=semana');
    expect(screen.getByTestId('periodo-semana')).toHaveAttribute('aria-pressed', 'true');
    // Sin periodo anterior con datos: sin variación y sin gráficos vacíos.
    expect(
      within(screen.getByTestId('tarjeta-citas')).getByText('Sin datos del periodo anterior'),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('grafico-por-dia')).not.toBeInTheDocument();
    expect(screen.getAllByText('Sin ingresos en este periodo.')).toHaveLength(3);

    expect(await screen.findByTestId(`barbero-${LUIS}`)).toBeInTheDocument();
    expect(screen.queryByText('Pedro')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId(`barbero-${LUIS}`));
    await waitFor(() =>
      expect(enrutador.state.location.search).toBe(`?periodo=semana&barbero=${LUIS}`),
    );
    await waitFor(() => {
      const ultima = consultaDe(
        api,
        api.fetch.mock.calls.filter(([url]) => esEstadisticas(url)).length - 1,
      );
      expect(ultima.get('barberoId')).toBe(LUIS);
      expect(ultima.get('periodo')).toBe('semana');
    });
  });

  it('rango: no consulta hasta tener las dos fechas válidas; con fechas válidas las envía', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));

    const { enrutador } = renderizarPanel(
      '/estadisticas?periodo=rango&desde=2026-12-10&hasta=2026-12-01',
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La fecha final debe ser igual o posterior a la inicial.',
    );
    expect(api.fetch.mock.calls.some(([url]) => esEstadisticas(url))).toBe(false);

    await enrutador.navigate('/estadisticas?periodo=rango&desde=2026-12-01&hasta=2026-12-10');
    await screen.findByTestId('tarjeta-ingresos');
    const consulta = consultaDe(api, 0);
    expect(consulta.get('periodo')).toBe('rango');
    expect(consulta.get('desde')).toBe('2026-12-01');
    expect(consulta.get('hasta')).toBe('2026-12-10');
  });

  it('carga: esqueleto sin spinner mientras llega la respuesta', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => new Promise<Response>(() => {}));

    renderizarPanel('/estadisticas');
    expect(await screen.findByTestId('esqueleto-estadisticas')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('error de red: muestra Reintentar y vuelve a consultar', async () => {
    const api = configurarBase();
    api.responder(
      RUTA,
      () => json({ error: { codigo: 'INTERNO', mensaje: 'x', detalles: null } }, 500),
      () => json({ datos: MES }),
    );

    renderizarPanel('/estadisticas');
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByTestId('tarjeta-ingresos')).toBeInTheDocument();
  });

  it('HU-EST-02, EST-04 a EST-07 (T6.10): mapa de calor accesible, ocupación, servicios, asesor y clientes', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));

    renderizarPanel('/estadisticas');

    const mapa = await screen.findByRole('table', {
      name: 'Citas reservadas por día de la semana y hora de inicio',
    });
    expect(screen.getByText('Más demanda: martes de 10:00 a 11:00')).toBeInTheDocument();
    // Filas de 10:00 a 15:00 y la cifra en texto en cada celda.
    expect(within(mapa).getAllByRole('row')).toHaveLength(7);
    const pico = screen.getByTestId('celda-2-10');
    expect(pico).toHaveTextContent('3');
    expect(pico).toHaveAttribute('title', 'martes 10:00: 3 citas');
    expect(pico).toHaveAttribute('data-nivel', '4');
    expect(screen.getByTestId('celda-2-15')).toHaveAttribute('title', 'martes 15:00: 1 cita');
    expect(screen.getByTestId('celda-1-10')).toHaveAttribute('data-nivel', '-1');
    expect(within(mapa).getByRole('columnheader', { name: 'martes' })).toBeInTheDocument();
    expect(within(mapa).getByRole('rowheader', { name: '15:00' })).toBeInTheDocument();

    expect(screen.getByText('Total: 18.8 %')).toBeInTheDocument();
    expect(screen.getByText('25 % · 150 de 600 min')).toBeInTheDocument();
    expect(screen.getByTestId('cifra-cancelaciones')).toHaveTextContent('3');
    expect(screen.getByTestId('cifra-ausencias')).toHaveTextContent('2');
    expect(screen.getByTestId('detalle-cancelaciones')).toHaveTextContent(
      'Cliente 1 · Equipo 1 · Anticipo vencido 1',
    );
    expect(
      within(screen.getByTestId(`barra-solicitado-${SERVICIO_CORTE}`)).getByText('2 citas'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId(`barra-ingreso-${SERVICIO_BARBA}`)).getByText('$20.00'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('cifra-reservaron')).toHaveTextContent('2 reservas (50 %)');
    expect(screen.getByTestId(`corte-${SERVICIO_CORTE}`)).toHaveTextContent('3');
    expect(screen.queryByText(/El asesor no se filtra por barbero/)).not.toBeInTheDocument();

    // RN-EST-C: "Sin visitas en 45 días" no se presenta como "Por recuperar".
    expect(screen.getByTestId('clientes-nuevos')).toHaveTextContent('1');
    expect(screen.getByTestId('clientes-sin-visitas')).toHaveTextContent('Sin visitas en 45 días4');
    const ayuda = screen.getByTestId('ayuda-sin-visitas');
    expect(ayuda).toHaveTextContent('umbral fijo');
    expect(ayuda).toHaveTextContent('las cifras pueden no coincidir');
    expect(within(ayuda).getByRole('link', { name: 'Ver Por recuperar' })).toHaveAttribute(
      'href',
      '/clientes-inactivos',
    );
  });

  it('demanda filtrada por barbero avisa que el asesor es de toda la barbería', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));

    renderizarPanel(`/estadisticas?barbero=${LUIS}`);
    expect(
      await screen.findByText('El asesor no se filtra por barbero: muestra toda la barbería.'),
    ).toBeInTheDocument();
    const demanda = api.fetch.mock.calls
      .map(([url]) => new URL(String(url)))
      .find((url) => url.pathname.endsWith('/demanda'));
    expect(demanda?.searchParams.get('barberoId')).toBe(LUIS);
  });

  it('EST-08: Exportar CSV descarga el archivo del mismo filtro con su BOM intacto', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));
    api.responder(
      `GET /barberias/${ID}/estadisticas/exportar`,
      () =>
        new Response('\uFEFFseccion,concepto,valor\r\n', {
          headers: { 'Content-Type': 'text/csv; charset=utf-8' },
        }),
      () => json({ error: { codigo: 'INTERNO', mensaje: 'x', detalles: null } }, 500),
    );
    const blobs: Blob[] = [];
    const crear = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:estadisticas';
    });
    Object.defineProperty(URL, 'createObjectURL', { value: crear, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
    const nombres: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      nombres.push(this.download);
    });

    renderizarPanel(`/estadisticas?periodo=semana&barbero=${LUIS}`);
    await screen.findByTestId('tarjeta-ingresos');
    fireEvent.click(screen.getByTestId('boton-exportar'));

    await waitFor(() => expect(nombres).toEqual(['estadisticas-2026-12-01-2026-12-16.csv']));
    const pedido = api.fetch.mock.calls
      .map(([url]) => new URL(String(url)))
      .find((url) => url.pathname.endsWith('/exportar'));
    expect(pedido?.searchParams.get('periodo')).toBe('semana');
    expect(pedido?.searchParams.get('barberoId')).toBe(LUIS);
    const bytes = new Uint8Array(await blobs[0]!.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);

    // Si falla, avisa sin romper la pantalla.
    fireEvent.click(screen.getByTestId('boton-exportar'));
    expect(
      await screen.findByText('No pudimos exportar el reporte. Inténtalo de nuevo.'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('boton-exportar')).toBeEnabled();
  });

  it('IA-12, RN-EST-E (T6.6): tarjeta Resumen de la semana con texto, recomendación y origen', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));
    api.responder(`GET /barberias/${ID}/estadisticas/resumen-semanal`, () =>
      json({
        datos: {
          semanaInicio: '2026-12-07',
          semanaFin: '2026-12-13',
          origen: 'IA',
          texto: 'Semana con 12 citas completadas e ingresos de $180.00. <b>no es HTML</b>',
          recomendacion: 'Abre más horarios el sábado.',
          generadoEn: '2026-12-14T12:00:00.000Z',
        },
      }),
    );

    renderizarPanel('/estadisticas');
    const tarjeta = await screen.findByRole('region', { name: 'Resumen de la semana' });
    expect(await within(tarjeta).findByText(/Semana con 12 citas completadas/)).toBeInTheDocument();
    // Texto plano: las etiquetas se ven como texto, nunca se interpretan.
    expect(within(tarjeta).getByText(/<b>no es HTML<\/b>/)).toBeInTheDocument();
    expect(tarjeta.querySelector('b')).toBeNull();
    expect(within(tarjeta).getByText('Semana del 7 al 13 de diciembre')).toBeInTheDocument();
    expect(within(tarjeta).getByText('Abre más horarios el sábado.')).toBeInTheDocument();
    expect(
      within(tarjeta).getByText('Redactado con IA a partir de tus cifras.'),
    ).toBeInTheDocument();
  });

  it('T6.6: sin resumen todavía explica cuándo llega', async () => {
    const api = configurarBase();
    api.responder(RUTA, () => json({ datos: MES }));

    renderizarPanel('/estadisticas');
    const tarjeta = await screen.findByRole('region', { name: 'Resumen de la semana' });
    expect(
      await within(tarjeta).findByText(
        'Cada lunes desde las 07:00 verás aquí el resumen de la semana anterior.',
      ),
    ).toBeInTheDocument();
  });

  it('utilidades: rangos, etiquetas y deltas', () => {
    expect(errorRango('', '2026-12-01')).toBe('Elige las dos fechas del rango.');
    expect(errorRango('2026-01-01', '2027-01-02')).toBe('El rango puede tener hasta 366 días.');
    expect(errorRango('2026-01-01', '2027-01-01')).toBeNull();
    expect(etiquetaRango('2026-12-16', '2026-12-16')).toBe('16 de diciembre');
    expect(etiquetaRango('2026-11-28', '2026-12-03')).toBe('28 de noviembre al 3 de diciembre');
    expect(etiquetaRango('2026-12-28', '2027-01-03')).toBe(
      '28 de diciembre de 2026 al 3 de enero de 2027',
    );
    expect(textoDelta({ actual: 5, anterior: 5, variacion: 0 }, 'porcentaje')).toEqual({
      texto: 'Igual que antes',
      tono: 'igual',
    });
    expect(textoDelta({ actual: 40, anterior: 39, variacion: 2.6 }, 'puntos').texto).toBe(
      '+1 punto',
    );
  });
});
