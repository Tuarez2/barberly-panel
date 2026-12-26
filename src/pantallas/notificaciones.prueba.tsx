// T10.46 y T9.16 (O3, AUT-09, PNL-01, D-84): campana con contador en Resumen,
// pagina /notificaciones, marcar una y todas como leidas, enlaces O3 de cada tipo, aislamiento al
// cambiar de barberia activa y consulta periodica cada 60 s solo con pestaña visible.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { DateTime } from 'luxon';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { NotificacionUsuario } from '@/api/contrato';
import { INTERVALO_SONDEO_NOTIFICACIONES_MS } from '@/api/notificaciones';
import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_BARBERIA_ACTIVA } from '@/sesion/almacen-barberia-activa';

import {
  agruparNotificacionesPanel,
  destinoNotificacionPanel,
  etiquetaContadorNotificaciones,
} from './notificaciones-utilidades';

const BARBERIA_1 = membresia('PROPIETARIO', 'Corte Fino', 1);
const BARBERIA_2 = membresia('PROPIETARIO', 'Barba Negra', 2);
const CITA_ID = '6f1c2a40-0000-4000-8000-000000000901';
const BLOQUEO_ID = '6f1c2a40-0000-4000-8000-000000000902';
const RESENA_ID = '6f1c2a40-0000-4000-8000-000000000903';
const REPORTE_ID = '6f1c2a40-0000-4000-8000-000000000904';

function simularAncho(ancho: number) {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: ancho >= Number(/(\d+)px/.exec(consulta)?.[1] ?? 0),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function fijarVisibilidad(estado: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: estado,
  });
}

function crearNotificacion(
  parcial: Partial<NotificacionUsuario> &
    Pick<NotificacionUsuario, 'id' | 'tipo' | 'titulo' | 'cuerpo'>,
): NotificacionUsuario {
  return {
    datos: { tipo: parcial.tipo, barberiaId: BARBERIA_1.barberia.id },
    leidaEn: null,
    creadoEn: new Date().toISOString(),
    ...parcial,
  };
}

function barberiaBase(id: string, nombre: string) {
  return {
    id,
    nombre,
    descripcion: null,
    direccion: 'Av. 123',
    telefono: '+593991234567',
    urlPortada: null,
    zonaHoraria: 'America/Guayaquil',
    publicada: true,
    visibleParaClientes: true,
    fechaRegresoEn: null,
    abierta: true,
    cierraA: null,
    calificacionPromedio: '4.80',
    totalResenas: 5,
    esFavorita: false,
    precioDesde: '10.00',
    latitud: null,
    longitud: null,
    horarios: [],
    cierres: [],
    reglas: {
      minutosMinCancelacion: 120,
      minutosMinAnticipacion: 30,
      diasMaxAnticipacion: 30,
      maxCitasActivas: 3,
      modoBloqueos: 'AVISAR',
      anticipoActivo: false,
      tipoAnticipo: 'FIJO',
      montoAnticipo: null,
      porcentajeAnticipo: null,
      minutosPagoAnticipo: 30,
      alcanceAnticipo: 'TODOS',
      serviciosSinAnticipo: [],
      anticipoDisponible: false,
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fijarVisibilidad('visible');
});

describe('T10.46 (O3, D-84): destinos, agrupacion y formato del contador', () => {
  it('mapea cada uno de los 8 tipos de aviso del propietario a su pantalla relacionada', () => {
    const casos: [NotificacionUsuario, string][] = [
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001001',
          tipo: 'BLOQUEO_POR_APROBAR',
          titulo: 'Bloqueo por aprobar',
          cuerpo: 'Carlos pide bloquear.',
          datos: {
            tipo: 'BLOQUEO_POR_APROBAR',
            barberiaId: BARBERIA_1.barberia.id,
            bloqueoId: BLOQUEO_ID,
          },
        }),
        '/horarios/cierres',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001002',
          tipo: 'BLOQUEO_CREADO',
          titulo: 'Nuevo bloqueo',
          cuerpo: 'Carlos bloqueó.',
          datos: {
            tipo: 'BLOQUEO_CREADO',
            barberiaId: BARBERIA_1.barberia.id,
            bloqueoId: BLOQUEO_ID,
          },
        }),
        '/horarios/cierres',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001003',
          tipo: 'CITA_CANCELADA',
          titulo: 'Cita cancelada',
          cuerpo: 'Mateo V. canceló.',
          datos: {
            tipo: 'CITA_CANCELADA',
            barberiaId: BARBERIA_1.barberia.id,
            citaId: CITA_ID,
          },
        }),
        `/agenda/citas/${CITA_ID}`,
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001004',
          tipo: 'CITA_SERVICIO_CAMBIADO',
          titulo: 'Servicio cambiado',
          cuerpo: 'Mateo V. cambió Corte → Barba.',
          datos: {
            tipo: 'CITA_SERVICIO_CAMBIADO',
            barberiaId: BARBERIA_1.barberia.id,
            citaId: CITA_ID,
          },
        }),
        `/agenda/citas/${CITA_ID}`,
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001005',
          tipo: 'NUEVA_RESENA',
          titulo: 'Nueva reseña',
          cuerpo: 'Sofia P. calificó 5★.',
          datos: {
            tipo: 'NUEVA_RESENA',
            barberiaId: BARBERIA_1.barberia.id,
            resenaId: RESENA_ID,
          },
        }),
        '/resenas',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001006',
          tipo: 'RESENA_REPORTADA',
          titulo: 'Reseña reportada',
          cuerpo: 'Se reportó una reseña.',
          datos: {
            tipo: 'RESENA_REPORTADA',
            barberiaId: BARBERIA_1.barberia.id,
            resenaId: RESENA_ID,
            reporteId: REPORTE_ID,
          },
        }),
        '/resenas',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001007',
          tipo: 'CITAS_SIN_CERRAR',
          titulo: 'Citas sin cerrar de ayer',
          cuerpo: 'Tienes 2 citas pendientes.',
          datos: {
            tipo: 'CITAS_SIN_CERRAR',
            barberiaId: BARBERIA_1.barberia.id,
            fecha: '2026-12-08',
          },
        }),
        '/agenda?vista=lista&fecha=2026-12-08&estado=CONFIRMADA',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001008',
          tipo: 'BARBERIA_PAUSADA',
          titulo: 'Tu barbería sigue pausada',
          cuerpo: 'Pasó la fecha prevista.',
          datos: {
            tipo: 'BARBERIA_PAUSADA',
            barberiaId: BARBERIA_1.barberia.id,
          },
        }),
        '/barberia',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001009',
          tipo: 'RESUMEN_SEMANAL',
          titulo: 'Tu resumen de la semana',
          cuerpo: 'Ya puedes ver cómo le fue a tu barbería.',
          datos: {
            tipo: 'RESUMEN_SEMANAL',
            barberiaId: BARBERIA_1.barberia.id,
            semanaInicio: '2026-12-07',
          },
        }),
        '/estadisticas',
      ],
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000001010',
          tipo: 'DEVOLUCION_ANTICIPO',
          titulo: 'Anticipo pausado por una devolución vencida',
          cuerpo: 'Revisa los casos abiertos.',
          datos: { tipo: 'DEVOLUCION_ANTICIPO', barberiaId: BARBERIA_1.barberia.id },
        }),
        '/devoluciones',
      ],
    ];

    for (const [aviso, esperado] of casos) {
      expect(destinoNotificacionPanel(aviso)).toBe(esperado);
    }
    expect(etiquetaContadorNotificaciones(7)).toBe('7');
    expect(etiquetaContadorNotificaciones(105)).toBe('99+');
  });

  it('agrupa en Hoy, Esta semana y Anteriores en la zona horaria de la barberia', () => {
    const referencia = DateTime.fromISO('2026-12-10T15:00:00.000Z'); // 10:00 Guayaquil
    const secciones = agruparNotificacionesPanel(
      [
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000002001',
          tipo: 'NUEVA_RESENA',
          titulo: 'Hoy',
          cuerpo: 'Hoy',
          creadoEn: '2026-12-10T06:00:00.000Z', // 01:00 Guayaquil del 10 dic
        }),
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000002002',
          tipo: 'NUEVA_RESENA',
          titulo: 'Semana',
          cuerpo: 'Semana',
          creadoEn: '2026-12-07T15:00:00.000Z',
        }),
        crearNotificacion({
          id: '6f1c2a40-0000-4000-8000-000000002003',
          tipo: 'NUEVA_RESENA',
          titulo: 'Anterior',
          cuerpo: 'Anterior',
          creadoEn: '2026-11-20T15:00:00.000Z',
        }),
      ],
      'America/Guayaquil',
      referencia,
    );
    expect(secciones.map((s) => s.clave)).toEqual(['HOY', 'SEMANA', 'ANTERIORES']);
  });
});

describe('T10.46 (PNL-01, AUT-09, D-84): campana, bandeja, marcar leidas y cambio de barberia', () => {
  it('la campana de Resumen abre la bandeja y refleja las notificaciones pendientes al volver', async () => {
    simularAncho(1280);
    const id1 = '6f1c2a40-0000-4000-8000-000000003001';
    const id2 = '6f1c2a40-0000-4000-8000-000000003002';
    let items: NotificacionUsuario[] = [
      crearNotificacion({
        id: id1,
        tipo: 'BLOQUEO_POR_APROBAR',
        titulo: 'Bloqueo por aprobar',
        cuerpo: 'Carlos pide bloquear mañana.',
        datos: {
          tipo: 'BLOQUEO_POR_APROBAR',
          barberiaId: BARBERIA_1.barberia.id,
          bloqueoId: BLOQUEO_ID,
        },
      }),
      crearNotificacion({
        id: id2,
        tipo: 'NUEVA_RESENA',
        titulo: 'Nueva reseña',
        cuerpo: 'Mateo V. calificó con 5★ a Carlos.',
        datos: {
          tipo: 'NUEVA_RESENA',
          barberiaId: BARBERIA_1.barberia.id,
          resenaId: RESENA_ID,
        },
      }),
    ];

    const api = conSesionGuardada(perfilCon([BARBERIA_1]));
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}`, () =>
      json({ datos: barberiaBase(BARBERIA_1.barberia.id, BARBERIA_1.barberia.nombre) }),
    );
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}/notificaciones`, () => {
      const noLeidas = items.filter((i) => i.leidaEn === null).length;
      return json({
        datos: items,
        meta: { limite: 20, siguienteCursor: null, noLeidas },
      });
    });
    api.responder(`PATCH /barberias/${BARBERIA_1.barberia.id}/notificaciones/${id2}/leida`, () => {
      items = items.map((i) => (i.id === id2 ? { ...i, leidaEn: new Date().toISOString() } : i));
      return json({ datos: items.find((i) => i.id === id2) });
    });
    api.responder(`PATCH /barberias/${BARBERIA_1.barberia.id}/notificaciones/leidas`, () => {
      items = items.map((i) => ({ ...i, leidaEn: i.leidaEn ?? new Date().toISOString() }));
      return new Response(null, { status: 204 });
    });

    const { enrutador } = renderizarPanel('/resumen');

    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    const campana = await screen.findByRole('link', {
      name: 'Notificaciones, 2 notificaciones sin leer',
    });
    expect(within(menu).queryByRole('link', { name: /Notificaciones/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 }).closest('header')).toContainElement(campana);
    fireEvent.click(campana);
    expect(await screen.findByText('Carlos pide bloquear mañana.')).toBeInTheDocument();
    expect(screen.getByText('Mateo V. calificó con 5★ a Carlos.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Marcar leída: Nueva reseña' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Marcar leída: Nueva reseña' }),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(within(menu).getByRole('link', { name: 'Resumen' }));
    fireEvent.click(
      await screen.findByRole('link', { name: 'Notificaciones, 1 notificación sin leer' }),
    );

    fireEvent.click(await screen.findByRole('button', { name: 'Marcar todas como leídas' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Marcar todas como leídas' }),
      ).not.toBeInTheDocument(),
    );
    fireEvent.click(within(menu).getByRole('link', { name: 'Resumen' }));
    const sinPendientes = await screen.findByRole('link', { name: 'Notificaciones' });
    expect(sinPendientes.textContent).toBe('');
    fireEvent.click(sinPendientes);

    // Tocar el aviso de bloqueo abre /horarios/cierres (O3).
    fireEvent.click(await screen.findByText('Bloqueo por aprobar'));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/horarios/cierres'));
  });

  it('a 800 px muestra la campana una vez en el encabezado y a 400 px en la barra superior (D-155)', async () => {
    simularAncho(800);
    const api = conSesionGuardada(perfilCon([BARBERIA_1]));
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}/notificaciones`, () =>
      json({ datos: [], meta: { limite: 1, siguienteCursor: null, noLeidas: 4 } }),
    );
    const { unmount } = renderizarPanel('/servicios');

    const campanaTablet = await screen.findByRole('link', {
      name: 'Notificaciones, 4 notificaciones sin leer',
    });
    expect(campanaTablet).toHaveAttribute('href', '/notificaciones');
    expect(campanaTablet).toHaveTextContent('4');
    expect(screen.getByRole('heading', { level: 1 }).closest('header')).toContainElement(
      campanaTablet,
    );
    expect(screen.getAllByRole('link', { name: /Notificaciones/ })).toHaveLength(1);
    unmount();

    simularAncho(400);
    renderizarPanel('/servicios');
    const campanaMovil = await screen.findByRole('link', {
      name: 'Notificaciones, 4 notificaciones sin leer',
    });
    expect(campanaMovil.closest('header')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 }).closest('header')).not.toContainElement(
      campanaMovil,
    );
    expect(screen.getAllByRole('link', { name: /Notificaciones/ })).toHaveLength(1);
  });

  it('AUT-09: cambiar de barberia activa cambia de inmediato la bandeja y el contador', async () => {
    simularAncho(1280);
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, BARBERIA_1.id);
    const api = conSesionGuardada(perfilCon([BARBERIA_1, BARBERIA_2]));
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}`, () =>
      json({ datos: barberiaBase(BARBERIA_1.barberia.id, BARBERIA_1.barberia.nombre) }),
    );
    api.responder(`GET /barberias/${BARBERIA_2.barberia.id}`, () =>
      json({ datos: barberiaBase(BARBERIA_2.barberia.id, BARBERIA_2.barberia.nombre) }),
    );
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}/notificaciones`, () =>
      json({
        datos: [
          crearNotificacion({
            id: '6f1c2a40-0000-4000-8000-000000004001',
            tipo: 'NUEVA_RESENA',
            titulo: 'Aviso de Corte Fino',
            cuerpo: 'Solo de barbería 1.',
          }),
        ],
        meta: { limite: 20, siguienteCursor: null, noLeidas: 1 },
      }),
    );
    api.responder(`GET /barberias/${BARBERIA_2.barberia.id}/notificaciones`, () =>
      json({
        datos: [
          crearNotificacion({
            id: '6f1c2a40-0000-4000-8000-000000004002',
            tipo: 'BARBERIA_PAUSADA',
            titulo: 'Aviso de Barba Negra',
            cuerpo: 'Solo de barbería 2.',
            datos: { tipo: 'BARBERIA_PAUSADA', barberiaId: BARBERIA_2.barberia.id },
          }),
        ],
        meta: { limite: 20, siguienteCursor: null, noLeidas: 3 },
      }),
    );

    renderizarPanel('/notificaciones');
    expect(await screen.findByText('Aviso de Corte Fino')).toBeInTheDocument();
    expect(screen.queryByText('Aviso de Barba Negra')).not.toBeInTheDocument();

    // Cambiar de barbería en el conmutador.
    fireEvent.click(screen.getByTestId('barberia-activa'));
    const lista = within(await screen.findByRole('list', { name: 'Barbería activa' }));
    fireEvent.click(lista.getByRole('button', { name: 'Barba Negra' }));

    expect(await screen.findByText('Aviso de Barba Negra')).toBeInTheDocument();
    expect(screen.queryByText('Aviso de Corte Fino')).not.toBeInTheDocument();
    const menu = screen.getByRole('navigation', { name: 'Menú del panel' });
    fireEvent.click(within(menu).getByRole('link', { name: 'Resumen' }));
    expect(
      await screen.findByRole('link', { name: 'Notificaciones, 3 notificaciones sin leer' }),
    ).toBeInTheDocument();
  });

  it('muestra estado vacio y estado de error con Reintentar', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(perfilCon([BARBERIA_1]));
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}`, () =>
      json({ datos: barberiaBase(BARBERIA_1.barberia.id, BARBERIA_1.barberia.nombre) }),
    );
    api.responder(
      `GET /barberias/${BARBERIA_1.barberia.id}/notificaciones?limite=20`,
      () => errorApi('INTERNO', 500),
      () => json({ datos: [], meta: { limite: 20, siguienteCursor: null, noLeidas: 0 } }),
    );
    api.responder(`GET /barberias/${BARBERIA_1.barberia.id}/notificaciones?limite=1`, () =>
      json({ datos: [], meta: { limite: 1, siguienteCursor: null, noLeidas: 0 } }),
    );

    renderizarPanel('/notificaciones');
    expect(await screen.findByText('No pudimos cargar tus notificaciones.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Sin notificaciones por ahora')).toBeInTheDocument();
  });

  it('consulta periodica cada 60 s solo con la pestaña visible y refresca al volver a visible', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    simularAncho(1280);
    fijarVisibilidad('visible');
    const api = conSesionGuardada(perfilCon([BARBERIA_1]));
    const rutaContador = `GET /barberias/${BARBERIA_1.barberia.id}/notificaciones?limite=1`;
    api.responder(rutaContador, () =>
      json({ datos: [], meta: { limite: 1, siguienteCursor: null, noLeidas: 1 } }),
    );

    renderizarPanel('/resumen');
    await waitFor(() => expect(api.solicitudes(rutaContador).length).toBe(1));

    // Con pestaña visible, tras 60 s vuelve a consultar.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVALO_SONDEO_NOTIFICACIONES_MS);
    });
    await waitFor(() => expect(api.solicitudes(rutaContador).length).toBe(2));

    // Con pestaña oculta, avanzar 2 minutos NO dispara ninguna peticion.
    fijarVisibilidad('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INTERVALO_SONDEO_NOTIFICACIONES_MS * 2);
    });
    expect(api.solicitudes(rutaContador).length).toBe(2);

    // Al volver la pestaña a visible, refresca de inmediato.
    fijarVisibilidad('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await waitFor(() => expect(api.solicitudes(rutaContador).length).toBe(3));
  });
});
