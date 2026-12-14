// E5.C, T6.4 (EST-01 a EST-03, HU-EST-01, RN-38, D-85): página /estadisticas del panel.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ElementoPersonal, Estadisticas } from '@/api/contrato';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

import { errorRango, etiquetaRango, textoDelta } from './estadisticas';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const RUTA = `GET /barberias/${ID}/estadisticas`;
const CARLOS = '33333333-3333-4333-8333-333333333331';
const LUIS = '33333333-3333-4333-8333-333333333332';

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
  return api;
}

const consultaDe = (api: ReturnType<typeof configurarBase>, indice: number) =>
  new URL(
    String(
      api.fetch.mock.calls.filter(([url]) => String(url).includes('/estadisticas'))[indice]?.[0],
    ),
  ).searchParams;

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
        api.fetch.mock.calls.filter(([url]) => String(url).includes('/estadisticas')).length - 1,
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
    expect(api.fetch.mock.calls.some(([url]) => String(url).includes('/estadisticas'))).toBe(false);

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
