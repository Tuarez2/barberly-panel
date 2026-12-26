// O4 "Visible para clientes" en /barberia y /resumen (E4D.H, T10.38, D-83, RN-PAU-A, RN-PAU-B).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;

const CODIGOS = [
  'DATOS',
  'SERVICIOS',
  'HORARIO',
  'EQUIPO',
  'HORARIO_BARBEROS',
  'PORTADA',
  'UBICACION',
] as const;

function detalleBarberia(cambios: Record<string, unknown> = {}) {
  return {
    id: ID,
    nombre: 'Corte Fino',
    descripcion: 'Cortes clásicos.',
    direccion: 'Av. V. E. Estrada 412, Guayaquil',
    telefono: '+593991234567',
    urlPortada: null,
    latitud: null,
    longitud: null,
    abierta: true,
    cierraA: '19:00',
    calificacionPromedio: '0.00',
    totalResenas: 0,
    esFavorita: false,
    precioDesde: '8.00',
    horarios: [],
    cierres: [],
    zonaHoraria: 'America/Guayaquil',
    reglas: {
      minutosMinCancelacion: 120,
      minutosMinAnticipacion: 30,
      diasMaxAnticipacion: 30,
      maxCitasActivas: 3,
      anticipoActivo: false,
      anticipoDisponible: false,
      tipoAnticipo: 'FIJO',
      montoAnticipo: null,
      porcentajeAnticipo: null,
      minutosPagoAnticipo: 30,
      alcanceAnticipo: 'TODOS',
      serviciosSinAnticipo: [],
      modoBloqueos: 'AVISAR',
    },
    publicada: true,
    visibleParaClientes: true,
    fechaRegresoEn: null,
    activo: true,
    ...cambios,
  };
}

const serieVacia = [
  { fecha: '2026-12-01', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-02', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-03', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-04', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-05', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-06', citas: 0, ingresos: '0.00', ocupacion: 0 },
  { fecha: '2026-12-07', citas: 0, ingresos: '0.00', ocupacion: 0 },
];

const comparacionVacia = {
  citasActual: 0,
  citasAnterior: 0,
  ingresosActual: '0.00',
  ingresosAnterior: '0.00',
};

beforeEach(() => {
  // Lunes 2026-12-07 10:00 America/Guayaquil (15:00 UTC).
  Settings.now = () => Date.parse('2026-12-07T15:00:00.000Z');
});

afterEach(() => {
  Settings.now = () => Date.now();
});

describe('O4 — Visible para clientes en /barberia y /resumen (D-83)', () => {
  it('pausa desde /barberia mostrando el conteo de citas activas, aclarando que no se cancelan y enviando fechaRegresoEn UTC', async () => {
    let estado = detalleBarberia();
    const cuerposPatch: unknown[] = [];
    const api = conSesionGuardada(propietario);

    api.responder(`GET /barberias/${ID}`, () => json({ datos: estado }));
    api.responder(`GET /barberias/${ID}/citas?hasta=2026-12-15`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 1, total: 2 } }),
    );
    api.responder(`GET /barberias/${ID}/citas`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 1, total: 5 } }),
    );
    api.responder(`PATCH /barberias/${ID}/visibilidad`, (solicitud) => {
      const cuerpo = solicitud.cuerpo as {
        visibleParaClientes: boolean;
        fechaRegresoEn?: string | null;
      };
      cuerposPatch.push(cuerpo);
      estado = detalleBarberia({
        visibleParaClientes: cuerpo.visibleParaClientes,
        fechaRegresoEn: cuerpo.fechaRegresoEn ?? null,
      });
      return json({
        datos: {
          id: ID,
          publicada: true,
          visibleParaClientes: cuerpo.visibleParaClientes,
          fechaRegresoEn: cuerpo.fechaRegresoEn ?? null,
        },
      });
    });
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({
        datos: {
          publicada: true,
          visibleParaClientes: estado.visibleParaClientes,
          fechaRegresoEn: estado.fechaRegresoEn,
          activo: true,
          progreso: { completos: 4, total: 4 },
          pasos: CODIGOS.map((codigo) => ({ codigo, requerido: true, completo: true })),
        },
      }),
    );

    renderizarPanel('/barberia');

    const interruptor = await screen.findByRole('switch', { name: 'Visible para clientes' });
    expect(interruptor).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(interruptor);

    const dialogo = await screen.findByRole('alertdialog');
    // Por defecto cuenta próximos 30 días (5 citas) y aclara que no se cancelan.
    expect(
      await within(dialogo).findByText(
        /Tienes 5 citas activas en los próximos 30 días\. No se cancelan/,
      ),
    ).toBeInTheDocument();

    // Elegir fecha de regreso 2026-12-15 recalcula el conteo hasta esa fecha (2 citas).
    const inputFecha = within(dialogo).getByLabelText('Fecha de regreso (opcional)');
    fireEvent.change(inputFecha, { target: { value: '2026-12-15' } });
    expect(
      await within(dialogo).findByText(
        /Tienes 2 citas activas hasta el 15 dic 2026\. No se cancelan/,
      ),
    ).toBeInTheDocument();

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Pausar barbería' }));

    await screen.findByText('Pausada');
    expect(cuerposPatch).toEqual([
      {
        visibleParaClientes: false,
        fechaRegresoEn: '2026-12-15T05:00:00Z',
      },
    ]);
  });

  it('muestra "Tu barbería sigue pausada" en /resumen cuando pasó fechaRegresoEn y permite reactivarla', async () => {
    let pausada = true;
    const cuerposPatch: unknown[] = [];
    const api = conSesionGuardada(propietario);

    api.responder(`GET /barberias/${ID}`, () =>
      json({
        datos: detalleBarberia({
          visibleParaClientes: !pausada,
          fechaRegresoEn: pausada ? '2026-12-05T05:00:00.000Z' : null,
        }),
      }),
    );
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({
        datos: {
          publicada: true,
          visibleParaClientes: !pausada,
          fechaRegresoEn: pausada ? '2026-12-05T05:00:00.000Z' : null,
          activo: true,
          progreso: { completos: 4, total: 4 },
          pasos: CODIGOS.map((codigo) => ({
            codigo,
            requerido: ['DATOS', 'SERVICIOS', 'HORARIO', 'EQUIPO'].includes(codigo),
            completo: true,
          })),
        },
      }),
    );
    api.responder(`GET /barberias/${ID}/resumen`, () =>
      json({
        datos: {
          fecha: '2026-12-07',
          citas: {
            total: 0,
            completadas: 0,
            porAtender: 0,
            porCerrar: 0,
            canceladas: 0,
            ausentes: 0,
          },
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
          avisos: pausada ? [{ tipo: 'BARBERIA_PAUSADA', cantidad: 1 }] : [],
        },
      }),
    );
    api.responder(`GET /barberias/${ID}/bloqueos`, () => json({ datos: [], meta: { total: 0 } }));
    api.responder(`PATCH /barberias/${ID}/visibilidad`, (solicitud) => {
      cuerposPatch.push(solicitud.cuerpo);
      pausada = false;
      return json({
        datos: {
          id: ID,
          publicada: true,
          visibleParaClientes: true,
          fechaRegresoEn: null,
        },
      });
    });

    renderizarPanel('/resumen');

    const tarjeta = await screen.findByTestId('tarjeta-barberia-pausada');
    expect(within(tarjeta).getByText('Tu barbería sigue pausada')).toBeInTheDocument();
    // D-156: la tarjeta de barbería pausada nunca lleva botón rojo.
    const botonReactivar = within(tarjeta).getByRole('button', { name: 'Reactivar barbería' });
    expect(botonReactivar).toHaveAttribute('data-variant', 'outline');

    fireEvent.click(botonReactivar);

    await waitFor(() =>
      expect(screen.queryByTestId('tarjeta-barberia-pausada')).not.toBeInTheDocument(),
    );
    expect(screen.queryByText('Tu barbería ya está publicada')).not.toBeInTheDocument();
    expect(cuerposPatch).toEqual([{ visibleParaClientes: true }]);
  });
});
