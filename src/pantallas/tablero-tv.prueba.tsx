// E4D.G, T10.33 (AGE-01, PNL-01, D-57, D-82): pruebas del Tablero para TV (/tablero).
// Verifica formato corto D-57, estados (En curso / Siguiente / Más tarde), exclusión de citas
// completadas/canceladas/ausentes, cero teléfonos/notas/correos/marcas, tema oscuro local,
// ausencia de navegación al resto del panel (solo "Salir del modo TV" -> /agenda),
// Wake Lock y resistencia ante cortes de red.
import { focusManager } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { DateTime } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CitaAgenda, EstadoCita, MarcaCliente } from '@/api/contrato';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const ZONA = 'America/Guayaquil';

function citaHoy(
  id: string,
  inicioMinDesdeAhora: number,
  duracionMin: number,
  opciones: {
    estado?: EstadoCita;
    marcaCliente?: MarcaCliente | null;
    barberoId?: string;
    barberoNombre?: string;
    clienteNombre?: string;
    telefono?: string | null;
    servicioNombre?: string;
  },
): CitaAgenda {
  const ahora = DateTime.now().setZone(ZONA);
  const inicio = ahora.plus({ minutes: inicioMinDesdeAhora });
  const fin = inicio.plus({ minutes: duracionMin });
  return {
    id,
    iniciaEn: inicio.toUTC().toISO()!,
    terminaEn: fin.toUTC().toISO()!,
    estado: opciones.estado ?? 'CONFIRMADA',
    pendienteDeCierre: false,
    marcaCliente: opciones.marcaCliente ?? 'AUSENCIAS',
    cliente: {
      clave: 'u:11111111-1111-4111-8111-111111111111',
      nombre: opciones.clienteNombre ?? 'Mateo Villalba',
      telefono: opciones.telefono ?? '+593991234567',
    },
    servicio: {
      id: '22222222-2222-4222-8222-222222222222',
      nombre: opciones.servicioNombre ?? 'Corte clásico',
    },
    barbero: {
      id: opciones.barberoId ?? '33333333-3333-4333-8333-333333333333',
      nombreVisible: opciones.barberoNombre ?? 'Carlos',
    },
  };
}

function configurarBase(citas: CitaAgenda[]) {
  const hoy = DateTime.now().setZone(ZONA).toFormat('yyyy-MM-dd');
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, nombre: 'Corte Fino', zonaHoraria: ZONA } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({
      datos: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          rol: 'BARBERO',
          estado: 'ACTIVO',
          barbero: {
            id: '33333333-3333-4333-8333-333333333333',
            nombreVisible: 'Carlos',
            urlFoto: null,
          },
        },
      ],
    }),
  );
  api.responder(`GET /barberias/${ID}/agenda`, () =>
    json({
      datos: {
        desde: hoy,
        hasta: hoy,
        zonaHoraria: ZONA,
        dias: [{ fecha: hoy, citas, bloqueos: [], completadas: 0, ingresos: '0.00' }],
        totalCompletadas: 0,
        totalIngresos: '0.00',
      },
    }),
  );
  return api;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('T10.33 (D-82): Tablero para TV (/tablero)', () => {
  it('muestra citas activas de hoy con nombre corto D-57, estados y sin teléfonos, notas ni marcas', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const requestWakeLock = vi.fn().mockResolvedValue({ release });
    Object.defineProperty(navigator, 'wakeLock', {
      value: { request: requestWakeLock },
      configurable: true,
    });

    const citas: CitaAgenda[] = [
      // En curso (empezó hace 10 min, dura 30 min)
      {
        ...citaHoy('c-en-curso', -10, 30, {
          clienteNombre: 'Mateo Villalba',
          telefono: '+593991112233',
          marcaCliente: 'AUSENCIAS',
          servicioNombre: 'Degradado',
        }),
        anticipo: { estado: 'PAGADO', monto: '5.00', venceEn: null },
      },
      // Siguiente (en 40 min)
      {
        ...citaHoy('c-siguiente', 40, 30, {
          estado: 'PENDIENTE',
          clienteNombre: 'Diego Paredes',
          telefono: '+593994445566',
          marcaCliente: 'PRIMERA_VISITA',
          servicioNombre: 'Barba',
        }),
        anticipo: {
          estado: 'PENDIENTE',
          monto: '4.50',
          venceEn: DateTime.now().plus({ minutes: 20 }).toUTC().toISO()!,
        },
      },
      // Más tarde (en 90 min)
      citaHoy('c-tarde', 90, 30, {
        clienteNombre: 'Luis',
        marcaCliente: 'FRECUENTE',
        servicioNombre: 'Corte clásico',
      }),
      // Completada (debe quedar excluida)
      citaHoy('c-completada', 120, 30, {
        estado: 'COMPLETADA',
        clienteNombre: 'Pedro Oculto',
        marcaCliente: 'VOLVIO',
      }),
      // Cancelada (debe quedar excluida)
      citaHoy('c-cancelada', 150, 30, {
        estado: 'CANCELADA',
        clienteNombre: 'Andrés Cancelado',
      }),
    ];

    configurarBase(citas);
    const { unmount } = renderizarPanel('/tablero');

    const raiz = await screen.findByTestId('tablero-tv');
    expect(raiz).toHaveAttribute('data-tema', 'oscuro');

    expect(await screen.findByText('Mateo V.')).toBeInTheDocument();
    expect(screen.getByText('Diego P.')).toBeInTheDocument();
    expect(screen.getByText('Luis')).toBeInTheDocument();
    expect(screen.getByText('En curso')).toBeInTheDocument();
    expect(screen.getByText('Siguiente')).toBeInTheDocument();
    expect(screen.getByText('Más tarde')).toBeInTheDocument();

    // Excluye completadas y canceladas.
    expect(screen.queryByText(/Pedro/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Andrés/)).not.toBeInTheDocument();

    // Cero teléfonos, notas, correos, marcas del cliente ni datos de anticipo (D-157).
    expect(screen.queryByText(/Anticipo/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\$5\.00|\$4\.50/)).not.toBeInTheDocument();
    expect(screen.queryByText(/59399/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Nota privada/)).not.toBeInTheDocument();
    expect(screen.queryByText('Ausencias')).not.toBeInTheDocument();
    expect(screen.queryByText('Primera visita')).not.toBeInTheDocument();
    expect(screen.queryByText('Frecuente')).not.toBeInTheDocument();
    expect(screen.queryByText('Volvió')).not.toBeInTheDocument();
    expect(screen.queryByText(/@/)).not.toBeInTheDocument();

    // Ajuste B: sin navegación al resto del panel; único enlace es "Salir del modo TV" -> /agenda.
    const enlaces = screen.getAllByRole('link');
    expect(enlaces).toHaveLength(1);
    expect(enlaces[0]).toHaveTextContent('Salir del modo TV');
    expect(enlaces[0]).toHaveAttribute('href', '/agenda');

    // Wake Lock solicitado y liberado al desmontar.
    await waitFor(() => expect(requestWakeLock).toHaveBeenCalledWith('screen'));
    unmount();
    await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
  });

  it('muestra error recuperable si la carga inicial falla y mantiene enlace para salir', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, nombre: 'Corte Fino', zonaHoraria: ZONA } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () => json({ datos: [] }));
    api.responder(`GET /barberias/${ID}/agenda`, () =>
      json({ error: { codigo: 'ERROR_INTERNO', mensaje: 'Sin red' } }, 500),
    );

    renderizarPanel('/tablero');

    expect(await screen.findByText('No pudimos cargar los turnos de hoy.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Salir del modo TV' })).toHaveAttribute(
      'href',
      '/agenda',
    );
  });

  it('conserva los últimos turnos y muestra aviso discreto si falla un refresco posterior', async () => {
    const hoy = DateTime.now().setZone(ZONA).toFormat('yyyy-MM-dd');
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({ datos: { id: ID, nombre: 'Corte Fino', zonaHoraria: ZONA } }),
    );
    api.responder(`GET /barberias/${ID}/personal`, () => json({ datos: [] }));

    let intentos = 0;
    api.responder(`GET /barberias/${ID}/agenda`, () => {
      intentos += 1;
      if (intentos === 1) {
        return json({
          datos: {
            desde: hoy,
            hasta: hoy,
            zonaHoraria: ZONA,
            dias: [
              {
                fecha: hoy,
                citas: [citaHoy('c-viva', 15, 30, { clienteNombre: 'Carlos Méndez' })],
                bloqueos: [],
                completadas: 0,
                ingresos: '0.00',
              },
            ],
            totalCompletadas: 0,
            totalIngresos: '0.00',
          },
        });
      }
      return json({ error: { codigo: 'ERROR_INTERNO', mensaje: 'Corte de red' } }, 503);
    });

    renderizarPanel('/tablero');

    expect(await screen.findByText('Carlos M.')).toBeInTheDocument();
    expect(screen.queryByTestId('aviso-sin-conexion-tv')).not.toBeInTheDocument();

    // Dispara un refresco que falla por corte de red: los turnos previos siguen visibles.
    focusManager.setFocused(false);
    focusManager.setFocused(true);

    expect(await screen.findByTestId('aviso-sin-conexion-tv')).toHaveTextContent(/Sin conexión/);
    expect(screen.getByText('Carlos M.')).toBeInTheDocument();
  });
});
