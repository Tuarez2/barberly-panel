// O6 "Cambiar servicio" desde el detalle de cita del panel (E4D.H, T10.39, D-83, RN-CS-A, RN-CS-B).
import { fireEvent, screen } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const CITA_ID = '6f1c2a40-0000-4000-8000-000000000901';
const BARBERO_ID = '6f1c2a40-0000-4000-8000-000000000501';
const SRV_CORTE = '6f1c2a40-0000-4000-8000-000000000601';
const SRV_BARBA = '6f1c2a40-0000-4000-8000-000000000602';
const SRV_COMBO = '6f1c2a40-0000-4000-8000-000000000603';
const SRV_OTRO = '6f1c2a40-0000-4000-8000-000000000604';

function crearCita(cambios: Record<string, unknown> = {}) {
  return {
    id: CITA_ID,
    estado: 'CONFIRMADA',
    iniciaEn: '2026-12-08T15:00:00.000Z',
    terminaEn: '2026-12-08T15:30:00.000Z',
    duracionReserva: 30,
    precioReserva: '10.00',
    notas: 'Sin navaja',
    anticipoVenceEn: null,
    anticipoPagado: null,
    cancelableHastaEn: '2026-12-08T15:00:00.000Z',
    barberia: {
      id: ID,
      nombre: 'Corte Fino',
      direccion: 'Av. 9 de Octubre 100',
      telefono: '+593991234567',
      urlPortada: null,
      zonaHoraria: 'America/Guayaquil',
      latitud: null,
      longitud: null,
    },
    servicio: { id: SRV_CORTE, nombre: 'Corte clásico' },
    barbero: { id: BARBERO_ID, nombreVisible: 'Carlos', urlFoto: null },
    canceladaEn: null,
    motivoCancelacion: null,
    cancelacionTardia: false,
    puedeCancelar: true,
    urlFotoReferencia: null,
    tieneResena: false,
    puedeResenar: false,
    resena: null,
    cliente: { clave: null, nombre: 'Mateo Vera', telefono: '+593991112233' },
    marcaCliente: null,
    pendienteDeCierre: false,
    montoSugerido: '10.00',
    pago: null,
    ...cambios,
  };
}

function prepararApi(citaInicial: Record<string, unknown>) {
  let citaActual = citaInicial;
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}`, () =>
    json({
      datos: {
        id: ID,
        nombre: 'Corte Fino',
        zonaHoraria: 'America/Guayaquil',
        publicada: true,
        visibleParaClientes: true,
        fechaRegresoEn: null,
        activo: true,
      },
    }),
  );
  api.responder(`GET /barberias/${ID}/agenda`, () =>
    json({
      datos: {
        desde: '2026-12-08',
        hasta: '2026-12-08',
        zonaHoraria: 'America/Guayaquil',
        dias: [],
        citas: [],
        bloqueos: [],
        ingresos: '0.00',
        completadas: 0,
      },
    }),
  );
  api.responder(`GET /barberias/${ID}/barberos`, () =>
    json({
      datos: [
        {
          id: BARBERO_ID,
          nombreVisible: 'Carlos',
          urlFoto: null,
          servicios: [SRV_CORTE, SRV_BARBA, SRV_COMBO],
        },
      ],
      meta: { total: 1 },
    }),
  );
  api.responder(`GET /barberias/${ID}/servicios`, () =>
    json({
      datos: [
        {
          id: SRV_CORTE,
          nombre: 'Corte clásico',
          descripcion: null,
          etiquetasEstilo: [],
          precio: '10.00',
          duracionMinutos: 30,
          activo: true,
          sinAnticipo: false,
        },
        {
          id: SRV_BARBA,
          nombre: 'Barba rápida',
          descripcion: null,
          etiquetasEstilo: [],
          precio: '5.00',
          duracionMinutos: 15,
          activo: true,
          sinAnticipo: false,
        },
        {
          id: SRV_COMBO,
          nombre: 'Corte y barba',
          descripcion: null,
          etiquetasEstilo: [],
          precio: '18.00',
          duracionMinutos: 60,
          activo: true,
          sinAnticipo: false,
        },
        {
          id: SRV_OTRO,
          nombre: 'Coloración (no ofrecido)',
          descripcion: null,
          etiquetasEstilo: [],
          precio: '25.00',
          duracionMinutos: 60,
          activo: true,
          sinAnticipo: false,
        },
      ],
      meta: { total: 4 },
    }),
  );
  api.responder(`GET /citas/${CITA_ID}`, () => json({ datos: citaActual }));
  api.responder(`GET /citas/${CITA_ID}/ficha-estilo`, () =>
    json({ datos: { notas: 'Sin navaja', urlFotoReferencia: null, ultimoServicio: null } }),
  );
  return {
    api,
    actualizarCita(nueva: Record<string, unknown>) {
      citaActual = nueva;
    },
  };
}

beforeEach(() => {
  Settings.now = () => Date.parse('2026-12-08T14:50:00.000Z');
});

afterEach(() => {
  Settings.now = () => Date.now();
});

describe('O6 — Cambiar servicio en el detalle de cita del panel (D-83)', () => {
  it('muestra solo los servicios del barbero, bloquea si el anticipo supera el precio y guarda el cambio', async () => {
    const citaInicial = crearCita({ anticipoPagado: '7.00', montoSugerido: '3.00' });
    const { api, actualizarCita } = prepararApi(citaInicial);
    const enviados: unknown[] = [];

    api.responder(`PATCH /citas/${CITA_ID}/servicio`, (solicitud) => {
      enviados.push(solicitud.cuerpo);
      const actualizada = crearCita({
        servicio: { id: SRV_COMBO, nombre: 'Corte y barba' },
        precioReserva: '18.00',
        duracionReserva: 60,
        terminaEn: '2026-12-08T16:00:00.000Z',
        anticipoPagado: '7.00',
        montoSugerido: '11.00',
      });
      actualizarCita(actualizada);
      return json({ datos: actualizada });
    });

    renderizarPanel(`/agenda/citas/${CITA_ID}?vista=dia&fecha=2026-12-08`);

    const botonCambiar = await screen.findByRole('button', { name: 'Cambiar servicio' });
    fireEvent.click(botonCambiar);

    // No aparece el servicio que el barbero no ofrece.
    await screen.findByText('Corte y barba');
    expect(screen.queryByText('Coloración (no ofrecido)')).not.toBeInTheDocument();

    // El servicio actual y Barba ($5 < $7 de anticipo) estan deshabilitados.
    const radioCorte = screen.getByRole('radio', { name: /Corte clásico/ });
    const radioBarba = screen.getByRole('radio', { name: /Barba rápida/ });
    const radioCombo = screen.getByRole('radio', { name: /Corte y barba/ });
    expect(radioCorte).toBeDisabled();
    expect(radioBarba).toBeDisabled();
    expect(
      screen.getByText(/El anticipo pagado \(\$7\.00\) supera este precio/),
    ).toBeInTheDocument();
    expect(radioCombo).toBeEnabled();

    fireEvent.click(radioCombo);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar servicio' }));

    await screen.findByText('$18.00');
    expect(enviados).toEqual([{ servicioId: SRV_COMBO }]);
  });

  it('oculta "Cambiar servicio" en citas PENDIENTE (Ajuste A) y muestra error claro ante HORARIO_OCUPADO', async () => {
    prepararApi(crearCita({ estado: 'PENDIENTE' }));
    const { unmount } = renderizarPanel(`/agenda/citas/${CITA_ID}?vista=dia&fecha=2026-12-08`);
    await screen.findByText('Mateo Vera');
    expect(screen.queryByRole('button', { name: 'Cambiar servicio' })).not.toBeInTheDocument();
    unmount();

    const { api } = prepararApi(crearCita());
    api.responder(`PATCH /citas/${CITA_ID}/servicio`, () => errorApi('HORARIO_OCUPADO', 409));
    renderizarPanel(`/agenda/citas/${CITA_ID}/cambiar-servicio?vista=dia&fecha=2026-12-08`);

    const radioCombo = await screen.findByRole('radio', { name: /Corte y barba/ });
    fireEvent.click(radioCombo);
    fireEvent.click(screen.getByRole('button', { name: 'Guardar servicio' }));

    expect(await screen.findByText(/ya tiene una cita/)).toBeInTheDocument();
  });

  it('D-105, RN-CS-A: el botón se ve hasta terminaEn y desde ese instante solo quedan Completar y Ausente', async () => {
    const terminaEn = Date.parse('2026-12-08T15:30:00.000Z');

    // Un milisegundo antes de terminar todavía se puede cambiar.
    Settings.now = () => terminaEn - 1;
    prepararApi(crearCita());
    const antes = renderizarPanel(`/agenda/citas/${CITA_ID}?vista=dia&fecha=2026-12-08`);
    expect(await screen.findByRole('button', { name: 'Cambiar servicio' })).toBeInTheDocument();
    antes.unmount();

    // En terminaEn exacto y después, no.
    for (const ahora of [terminaEn, terminaEn + 3_600_000]) {
      Settings.now = () => ahora;
      prepararApi(crearCita());
      const despues = renderizarPanel(`/agenda/citas/${CITA_ID}?vista=dia&fecha=2026-12-08`);
      expect(await screen.findByRole('button', { name: 'Completar' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Marcar ausente' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cambiar servicio' })).not.toBeInTheDocument();
      despues.unmount();
    }
  });

  it('D-105: si la API rechaza porque la cita ya terminó, explica que se registra al completarla', async () => {
    Settings.now = () => Date.parse('2026-12-08T15:40:00.000Z');
    const { api } = prepararApi(crearCita());
    api.responder(`PATCH /citas/${CITA_ID}/servicio`, () => errorApi('TRANSICION_INVALIDA', 409));
    renderizarPanel(`/agenda/citas/${CITA_ID}/cambiar-servicio?vista=dia&fecha=2026-12-08`);

    fireEvent.click(await screen.findByRole('radio', { name: /Corte y barba/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar servicio' }));

    expect(
      await screen.findByText('La cita ya terminó. Registra el servicio realizado al completarla.'),
    ).toBeInTheDocument();
  });

  it('D-105: TRANSICION_INVALIDA con la cita sin terminar mantiene el texto general', async () => {
    const { api } = prepararApi(crearCita());
    api.responder(`PATCH /citas/${CITA_ID}/servicio`, () => errorApi('TRANSICION_INVALIDA', 409));
    renderizarPanel(`/agenda/citas/${CITA_ID}/cambiar-servicio?vista=dia&fecha=2026-12-08`);

    fireEvent.click(await screen.findByRole('radio', { name: /Corte y barba/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar servicio' }));

    expect(
      await screen.findByText(/La cita cambió y ya no admite esta acción/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/La cita ya terminó/)).not.toBeInTheDocument();
  });
});
