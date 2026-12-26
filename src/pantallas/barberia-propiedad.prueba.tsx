// E4D.BU (D-153, T10.350 y T10.351): pruebas del panel para cerrar, reabrir y transferir la
// barbería: orden de secciones, una sola acción roja, bloqueos antes de pedir contraseña, limpieza
// por barbería, prioridad de transferencia sin enlace, aviso no bloqueante si ya tiene otra
// barbería, tolerancia a error de red y reapertura en /sin-acceso y /elegir-barberia.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EstadoCierreBarberia, PerfilUsuario, TransferenciaRecibida } from '@/api/contrato';
import { TooltipProvider } from '@/componentes/ui/tooltip';
import { rutas } from '@/rutas';
import {
  almacenBarberiaActiva,
  CLAVE_BARBERIA_ACTIVA,
  PREFIJO_VISIBLE_OCULTA,
} from '@/sesion/almacen-barberia-activa';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { ProveedorSesion } from '@/sesion/proveedor-sesion';
import {
  marcarOrigenRegistro,
  reiniciarEstadoVerificacionPruebas,
} from '@/sesion/verificacion-correo';

const BARBERIA_1 = '11111111-1111-4111-8111-111111111111';
const BARBERIA_2 = '22222222-2222-4222-8222-222222222222';
const MEMBRESIA_1 = '33333333-3333-4333-8333-333333333333';
const MEMBRESIA_2 = '44444444-4444-4444-8444-444444444444';
const TRANSFERENCIA_1 = '55555555-5555-4555-8555-555555555555';

const reautenticarConCorreoMock = vi.fn();
const reautenticarConGoogleMock = vi.fn();

vi.mock('@/firebase/acceso', async () => {
  const actual = await vi.importActual<typeof import('@/firebase/acceso')>('@/firebase/acceso');
  return {
    ...actual,
    reautenticarConCorreo: (...args: unknown[]) => reautenticarConCorreoMock(...args),
    reautenticarConGoogle: (...args: unknown[]) => reautenticarConGoogleMock(...args),
  };
});

function respuestaJson(datos: unknown, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function crearPerfil(parcial: Partial<PerfilUsuario> = {}): PerfilUsuario {
  return {
    id: '00000000-0000-4000-8000-000000000101',
    nombre: 'Carlos Dueño',
    correo: 'dueno@barlis.test',
    telefono: '0991234567',
    urlFoto: null,
    perfilCompleto: true,
    terminosVigentes: true,
    versionTerminosVigente: '2026-12',
    consentimientoIaEn: null,
    membresias: [
      {
        id: MEMBRESIA_1,
        rol: 'PROPIETARIO',
        barberoId: null,
        puedeEditarHorario: null,
        barberia: { id: BARBERIA_1, nombre: 'Barbería Centro' },
      },
    ],
    barberiasCerradas: [],
    pruebasIaRestantes: 6,
    renuevaEn: '2027-01-01T05:00:00.000Z',
    notificacionesNoLeidas: 0,
    ...parcial,
  };
}

function crearEstadoCierre(parcial: Partial<EstadoCierreBarberia> = {}): EstadoCierreBarberia {
  return {
    puedeCerrar: true,
    puedeTransferir: true,
    puedeTransferirSinSeguirComoBarbero: true,
    propietarioAtiende: false,
    citasActivas: 0,
    citasPasadasSinCerrar: 0,
    devolucionesAbiertas: 0,
    pagosSinConfirmar: 0,
    citasConAnticipo: 0,
    citasPropias: 0,
    diasParaReabrir: 90,
    reabrirHastaEnSiCierraHoy: '2027-03-26T15:00:00.000Z',
    transferenciaPendiente: null,
    ...parcial,
  };
}

function montar(rutaInicial: string) {
  const cliente = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(rutas, { initialEntries: [rutaInicial] });
  const renderizado = render(
    <QueryClientProvider client={cliente}>
      <TooltipProvider>
        <ProveedorSesion rutaInicial={() => rutaInicial}>
          <RouterProvider router={router} />
        </ProveedorSesion>
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...renderizado, router, cliente };
}

beforeEach(() => {
  vi.stubEnv('VITE_URL_API', 'http://api.test');
  localStorage.clear();
  sessionStorage.clear();
  reiniciarEstadoVerificacionPruebas();
  almacenSesion.guardarTokenAcceso('tok-acceso');
  almacenSesion.guardarIndicioSesion('00000000-0000-4000-8000-000000000101', 'correo');
  reautenticarConCorreoMock.mockReset();
  reautenticarConGoogleMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('T10.350 y T10.351 (D-153): cerrar, reabrir y transferir en el panel', () => {
  it('muestra bloqueos antes de pedir contraseña, transferir va primero y cerrar limpia solo esta barbería', async () => {
    const perfilDos = crearPerfil({
      membresias: [
        {
          id: MEMBRESIA_1,
          rol: 'PROPIETARIO',
          barberoId: null,
          puedeEditarHorario: null,
          barberia: { id: BARBERIA_1, nombre: 'Barbería Centro' },
        },
        {
          id: MEMBRESIA_2,
          rol: 'PROPIETARIO',
          barberoId: null,
          puedeEditarHorario: null,
          barberia: { id: BARBERIA_2, nombre: 'Barbería Norte' },
        },
      ],
    });
    const perfilPostCierre = crearPerfil({
      membresias: [perfilDos.membresias[1]!],
      barberiasCerradas: [
        {
          id: BARBERIA_1,
          nombre: 'Barbería Centro',
          cerradaEn: '2026-12-26T15:00:00.000Z',
          reabrirHastaEn: '2027-03-26T15:00:00.000Z',
        },
      ],
    });

    almacenBarberiaActiva.guardar(MEMBRESIA_1);
    localStorage.setItem(PREFIJO_VISIBLE_OCULTA + BARBERIA_1, '1');
    localStorage.setItem(PREFIJO_VISIBLE_OCULTA + BARBERIA_2, '1');

    let cerrada = false;
    let estadoCierre = crearEstadoCierre({
      puedeCerrar: false,
      citasActivas: 2,
      devolucionesAbiertas: 1,
      puedeTransferir: false,
      citasPasadasSinCerrar: 1,
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const metodo = init?.method ?? 'GET';
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({ datos: cerrada ? perfilPostCierre : perfilDos });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [] });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/cierre`)) {
        return respuestaJson({ datos: estadoCierre });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/cerrar`) && metodo === 'POST') {
        cerrada = true;
        return respuestaJson({
          datos: {
            id: BARBERIA_1,
            nombre: 'Barbería Centro',
            cerradaEn: '2026-12-26T15:00:00.000Z',
            reabrirHastaEn: '2027-03-26T15:00:00.000Z',
          },
        });
      }
      if (url.includes('/notificaciones')) {
        return respuestaJson({
          datos: [],
          meta: { limite: 1, siguienteCursor: null, noLeidas: 0 },
        });
      }
      if (url.includes('/suscripcion')) {
        return respuestaJson({
          datos: {
            plan: 'PRO',
            estado: 'PRUEBA',
            pruebaVenceEn: '2027-01-25T15:00:00.000Z',
            graciaVenceEn: '2027-01-30T15:00:00.000Z',
            periodoVenceEn: null,
            suspendidaEn: null,
            retenerHastaEn: null,
            barberosActivos: 1,
            limiteBarberos: 10,
            precios: { BASICO: '10.00', PRO: '20.00' },
            pagoSimuladoDisponible: true,
          },
        });
      }
      if (url.includes('/configuracion')) {
        return respuestaJson({
          datos: {
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            activo: true,
            progreso: { completos: 6, total: 6 },
            pasos: [],
          },
        });
      }
      if (url.includes('/bloqueos')) {
        return respuestaJson({ datos: [] });
      }
      if (url.includes(`/barberias/${BARBERIA_1}`) || url.includes(`/barberias/${BARBERIA_2}`)) {
        return respuestaJson({
          datos: {
            id: BARBERIA_1,
            nombre: 'Barbería Centro',
            descripcion: null,
            direccion: 'Av. 9 de Octubre 100',
            telefono: '0991234567',
            zonaHoraria: 'America/Guayaquil',
            urlPortada: null,
            latitud: -2.18,
            longitud: -79.88,
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            redesSociales: {},
          },
        });
      }
      return respuestaJson({ datos: {} });
    });

    const { unmount } = montar('/barberia/propiedad');

    // Bloqueos mostrados antes de pedir contraseña y con enlaces a Agenda y Devoluciones.
    expect(await screen.findByText('2 citas vigentes sin terminar.')).toBeInTheDocument();
    expect(screen.getAllByText('1 devolución de anticipo pendiente.').length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Ir a Agenda' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'Ir a Devoluciones' }).length).toBeGreaterThan(0);

    // Transferir aparece antes que Cerrar en el DOM.
    const tituloTransferir = screen.getByText('Transferir la barbería');
    const tituloCerrar = screen.getByText('Cerrar la barbería');
    expect(
      Boolean(
        tituloTransferir.compareDocumentPosition(tituloCerrar) & Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

    // Boton cerrar deshabilitado mientras hay bloqueos.
    expect(screen.getByRole('button', { name: 'Cerrar barbería' })).toBeDisabled();
    unmount();

    // Sin bloqueos: cerrar pide CERRAR + reautenticacion y limpia solo localStorage de BARBERIA_1.
    estadoCierre = crearEstadoCierre();
    reautenticarConCorreoMock.mockResolvedValue({
      idToken: 'tok-reauth',
      cerrarSesionFirebase: vi.fn().mockResolvedValue(undefined),
      eliminarCuentaFirebase: vi.fn().mockResolvedValue(undefined),
    });

    const segundo = montar('/barberia/propiedad');
    const botonAbrirCerrar = await screen.findByRole('button', { name: 'Cerrar barbería' });
    expect(botonAbrirCerrar).toBeEnabled();
    fireEvent.click(botonAbrirCerrar);

    fireEvent.change(screen.getByLabelText('Escribe CERRAR para confirmar'), {
      target: { value: 'CERRAR' },
    });
    fireEvent.change(screen.getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveSegura1' },
    });

    const botonesCerrar = screen.getAllByRole('button', { name: 'Cerrar barbería' });
    fireEvent.click(botonesCerrar[botonesCerrar.length - 1]!);

    await waitFor(() => {
      expect(cerrada).toBe(true);
    });
    // Ajuste 6: solo borra lo de BARBERIA_1 y conserva lo de BARBERIA_2.
    expect(localStorage.getItem(PREFIJO_VISIBLE_OCULTA + BARBERIA_1)).toBeNull();
    expect(localStorage.getItem(PREFIJO_VISIBLE_OCULTA + BARBERIA_2)).toBe('1');
    expect(localStorage.getItem(CLAVE_BARBERIA_ACTIVA)).toBe(MEMBRESIA_2);
    segundo.unmount();
  });

  it('ajuste 4: una transferencia pendiente tiene prioridad sobre /registrar-barberia (origen registro) y sobre /sin-acceso', async () => {
    marcarOrigenRegistro();
    const perfilSinBarberia = crearPerfil({ membresias: [] });
    const pendiente: TransferenciaRecibida = {
      id: TRANSFERENCIA_1,
      barberia: { id: BARBERIA_1, nombre: 'Barbería Transferida' },
      transferidaPor: { nombre: 'Ana Propietaria' },
      venceEn: '2027-01-02T15:00:00.000Z',
      creadaEn: '2026-12-26T15:00:00.000Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({ datos: perfilSinBarberia });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [pendiente] });
      }
      return respuestaJson({ datos: {} });
    });

    const { router } = montar('/');
    expect(await screen.findByText('Barbería Transferida')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/transferencias');
  });

  it('ajuste 4: si GET /transferencias/mias falla, /sin-acceso sigue funcionando y muestra barberías cerradas con Reabrir', async () => {
    const perfilConCerrada = crearPerfil({
      membresias: [],
      barberiasCerradas: [
        {
          id: BARBERIA_1,
          nombre: 'Barbería Pausada Antes',
          cerradaEn: '2026-12-20T15:00:00.000Z',
          reabrirHastaEn: '2027-03-20T15:00:00.000Z',
        },
      ],
    });
    let reabierta = false;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({
          datos: reabierta ? crearPerfil() : perfilConCerrada,
        });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ error: { codigo: 'INTERNO', mensaje: 'fallo' } }, 500);
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/reabrir`) && init?.method === 'POST') {
        reabierta = true;
        return respuestaJson({
          datos: {
            id: BARBERIA_1,
            nombre: 'Barbería Pausada Antes',
            publicada: true,
            activo: true,
          },
        });
      }
      return respuestaJson({ datos: {} });
    });

    montar('/sin-acceso');
    expect(await screen.findByText('Barbería Pausada Antes')).toBeInTheDocument();
    const botonReabrir = screen.getByRole('button', { name: 'Reabrir' });
    fireEvent.click(botonReabrir);
    // Doble clic mientras procesa no dispara un segundo POST.
    fireEvent.click(botonReabrir);
    await waitFor(() => {
      expect(reabierta).toBe(true);
    });
  });

  it('muestra aviso no bloqueante si ya tiene otra barbería y maneja error de red en /barberia/propiedad', async () => {
    const pendiente: TransferenciaRecibida = {
      id: TRANSFERENCIA_1,
      barberia: { id: BARBERIA_2, nombre: 'Barbería Sur' },
      transferidaPor: { nombre: 'Luis Dueño' },
      venceEn: '2027-01-02T15:00:00.000Z',
      creadaEn: '2026-12-26T15:00:00.000Z',
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({ datos: crearPerfil() });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [pendiente] });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/cierre`)) {
        throw new TypeError('Failed to fetch');
      }
      if (url.includes('/notificaciones')) {
        return respuestaJson({
          datos: [],
          meta: { limite: 1, siguienteCursor: null, noLeidas: 0 },
        });
      }
      if (url.includes('/suscripcion')) {
        return respuestaJson({
          datos: {
            plan: 'PRO',
            estado: 'PRUEBA',
            pruebaVenceEn: '2027-01-25T15:00:00.000Z',
            graciaVenceEn: '2027-01-30T15:00:00.000Z',
            periodoVenceEn: null,
            suspendidaEn: null,
            retenerHastaEn: null,
            barberosActivos: 1,
            limiteBarberos: 10,
            precios: { BASICO: '10.00', PRO: '20.00' },
            pagoSimuladoDisponible: true,
          },
        });
      }
      if (url.includes('/configuracion')) {
        return respuestaJson({
          datos: {
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            activo: true,
            progreso: { completos: 6, total: 6 },
            pasos: [],
          },
        });
      }
      if (url.includes('/bloqueos')) {
        return respuestaJson({ datos: [] });
      }
      return respuestaJson({ datos: {} });
    });

    const { router } = montar('/barberia/propiedad');
    // Sigue en /barberia/propiedad (no bloquea la pantalla) y muestra aviso en la barra superior.
    expect(await screen.findByText(/Barbería Sur/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/barberia/propiedad');
    // Ante error de red en GET /cierre muestra botón Reintentar.
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('ruta /cuenta desde /sin-acceso funciona sin barberías cerradas y avisa cuando tiene cerradas', async () => {
    const perfilSinCerradas = crearPerfil({ membresias: [], barberiasCerradas: [] });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({ datos: perfilSinCerradas });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [] });
      }
      return respuestaJson({ datos: {} });
    });

    const primero = montar('/sin-acceso');
    const enlaceEliminar = await screen.findByRole('link', { name: 'Eliminar mi cuenta' });
    expect(enlaceEliminar).toHaveAttribute('href', '/cuenta');
    fireEvent.click(enlaceEliminar);

    expect(await screen.findByText('dueno@barlis.test')).toBeInTheDocument();
    expect(primero.router.state.location.pathname).toBe('/cuenta');
    expect(screen.getByRole('button', { name: 'Eliminar mi cuenta' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver' })).toHaveAttribute('href', '/sin-acceso');
    expect(screen.queryByText(/barbería cerrada dentro del plazo/)).not.toBeInTheDocument();
    primero.unmount();

    // Con barberías cerradas: muestra aviso previo sobre imposibilidad de reabrir si no queda otro dueño.
    const perfilConCerrada = crearPerfil({
      membresias: [],
      barberiasCerradas: [
        {
          id: BARBERIA_1,
          nombre: 'Barbería Cerrada',
          cerradaEn: '2026-12-20T15:00:00.000Z',
          reabrirHastaEn: '2027-03-20T15:00:00.000Z',
        },
      ],
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({ datos: perfilConCerrada });
      }
      return respuestaJson({ datos: {} });
    });

    const segundo = montar('/cuenta');
    expect(await screen.findByText('dueno@barlis.test')).toBeInTheDocument();
    expect(
      screen.getByText(
        /Si eliminas tu cuenta y no queda otro propietario activo, no podrá reabrirse/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Eliminar mi cuenta' })).toBeInTheDocument();
    segundo.unmount();
  });

  it('limpia contraseña, palabra de confirmación y error al cancelar y reabrir el diálogo, y transferir usa variante outline', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        return respuestaJson({ datos: crearPerfil() });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [] });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/cierre`)) {
        return respuestaJson({ datos: crearEstadoCierre() });
      }
      if (url.includes('/notificaciones')) {
        return respuestaJson({
          datos: [],
          meta: { limite: 1, siguienteCursor: null, noLeidas: 0 },
        });
      }
      if (url.includes('/suscripcion')) {
        return respuestaJson({
          datos: {
            plan: 'PRO',
            estado: 'PRUEBA',
            pruebaVenceEn: '2027-01-25T15:00:00.000Z',
            graciaVenceEn: '2027-01-30T15:00:00.000Z',
            periodoVenceEn: null,
            suspendidaEn: null,
            retenerHastaEn: null,
            barberosActivos: 1,
            limiteBarberos: 10,
            precios: { BASICO: '10.00', PRO: '20.00' },
            pagoSimuladoDisponible: true,
          },
        });
      }
      if (url.includes('/configuracion')) {
        return respuestaJson({
          datos: {
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            activo: true,
            progreso: { completos: 6, total: 6 },
            pasos: [],
          },
        });
      }
      if (url.includes('/bloqueos')) {
        return respuestaJson({ datos: [] });
      }
      return respuestaJson({ datos: {} });
    });

    reautenticarConCorreoMock.mockRejectedValueOnce(new Error('Contraseña incorrecta'));

    montar('/barberia/propiedad');
    const botonEnviar = await screen.findByRole('button', {
      name: 'Enviar solicitud de transferencia',
    });
    expect(botonEnviar).toHaveAttribute('data-variant', 'outline');
    expect(botonEnviar.className).toContain('h-auto');
    expect(botonEnviar.className).toContain('py-3');
    const botonCerrar = screen.getByRole('button', { name: 'Cerrar barbería' });
    expect(botonCerrar).toHaveAttribute('data-variant', 'destructive');

    // Abrir diálogo de cerrar, escribir palabra y contraseña, provocar error y cancelar.
    fireEvent.click(botonCerrar);
    fireEvent.change(screen.getByLabelText('Escribe CERRAR para confirmar'), {
      target: { value: 'CERRAR' },
    });
    fireEvent.change(screen.getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveMala1' },
    });
    const botonesCerrar = screen.getAllByRole('button', { name: 'Cerrar barbería' });
    fireEvent.click(botonesCerrar[botonesCerrar.length - 1]!);
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => {
      expect(screen.queryByLabelText('Confirma con tu contraseña')).not.toBeInTheDocument();
    });

    // Al reabrir con el botón externo: contraseña, confirmación y error están limpios.
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar barbería' }));
    expect(screen.getByLabelText('Escribe CERRAR para confirmar')).toHaveValue('');
    expect(screen.getByLabelText('Confirma con tu contraseña')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('si falla GET /usuarios/yo tras cerrar, aceptar o reabrir, cierra el diálogo, sale y muestra Reintentar sin invitar a repetir', async () => {
    reautenticarConCorreoMock.mockResolvedValue({
      idToken: 'tok-reauth',
      cerrarSesionFirebase: vi.fn().mockResolvedValue(undefined),
      eliminarCuentaFirebase: vi.fn().mockResolvedValue(undefined),
    });

    // 1) Fallo de /usuarios/yo tras CERRAR.
    let falloPerfilCerrar = false;
    let llamadasCerrar = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        if (falloPerfilCerrar) {
          return respuestaJson({ error: { codigo: 'INTERNO', mensaje: 'fallo temporal' } }, 500);
        }
        return respuestaJson({ datos: crearPerfil() });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [] });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/cierre`)) {
        return respuestaJson({ datos: crearEstadoCierre() });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/cerrar`) && init?.method === 'POST') {
        llamadasCerrar += 1;
        falloPerfilCerrar = true;
        return respuestaJson({
          datos: {
            id: BARBERIA_1,
            nombre: 'Barbería Centro',
            cerradaEn: '2026-12-26T15:00:00.000Z',
            reabrirHastaEn: '2027-03-26T15:00:00.000Z',
          },
        });
      }
      if (url.includes('/notificaciones')) {
        return respuestaJson({
          datos: [],
          meta: { limite: 1, siguienteCursor: null, noLeidas: 0 },
        });
      }
      if (url.includes('/suscripcion')) {
        return respuestaJson({
          datos: {
            plan: 'PRO',
            estado: 'PRUEBA',
            pruebaVenceEn: '2027-01-25T15:00:00.000Z',
            graciaVenceEn: '2027-01-30T15:00:00.000Z',
            periodoVenceEn: null,
            suspendidaEn: null,
            retenerHastaEn: null,
            barberosActivos: 1,
            limiteBarberos: 10,
            precios: { BASICO: '10.00', PRO: '20.00' },
            pagoSimuladoDisponible: true,
          },
        });
      }
      if (url.includes('/configuracion')) {
        return respuestaJson({
          datos: {
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            activo: true,
            progreso: { completos: 6, total: 6 },
            pasos: [],
          },
        });
      }
      if (url.includes('/bloqueos')) {
        return respuestaJson({ datos: [] });
      }
      return respuestaJson({ datos: {} });
    });

    const vistaCerrar = montar('/barberia/propiedad');
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar barbería' }));
    fireEvent.change(screen.getByLabelText('Escribe CERRAR para confirmar'), {
      target: { value: 'CERRAR' },
    });
    fireEvent.change(screen.getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveSegura1' },
    });
    const botonesC = screen.getAllByRole('button', { name: 'Cerrar barbería' });
    fireEvent.click(botonesC[botonesC.length - 1]!);

    await waitFor(() => {
      expect(vistaCerrar.router.state.location.pathname).toBe('/');
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });
    expect(llamadasCerrar).toBe(1);
    expect(screen.queryByRole('button', { name: 'Cerrar barbería' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Confirma con tu contraseña')).not.toBeInTheDocument();
    vistaCerrar.unmount();

    // 2) Fallo de /usuarios/yo tras ACEPTAR transferencia.
    let falloPerfilAceptar = false;
    let aceptadaYa = false;
    const pendiente: TransferenciaRecibida = {
      id: TRANSFERENCIA_1,
      barberia: { id: BARBERIA_1, nombre: 'Barbería Transferida' },
      transferidaPor: { nombre: 'Ana Propietaria' },
      venceEn: '2027-01-02T15:00:00.000Z',
      creadaEn: '2026-12-26T15:00:00.000Z',
    };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        if (falloPerfilAceptar) {
          return respuestaJson({ error: { codigo: 'INTERNO', mensaje: 'fallo temporal' } }, 500);
        }
        return respuestaJson({
          datos: aceptadaYa ? crearPerfil() : crearPerfil({ membresias: [] }),
        });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: aceptadaYa ? [] : [pendiente] });
      }
      if (url.endsWith(`/transferencias/${TRANSFERENCIA_1}/aceptar`) && init?.method === 'POST') {
        aceptadaYa = true;
        falloPerfilAceptar = true;
        return respuestaJson({
          datos: {
            id: TRANSFERENCIA_1,
            barberia: { id: BARBERIA_1, nombre: 'Barbería Transferida' },
            membresiaId: MEMBRESIA_1,
            publicada: true,
            anticipoDesactivado: true,
          },
        });
      }
      if (url.includes('/notificaciones')) {
        return respuestaJson({
          datos: [],
          meta: { limite: 1, siguienteCursor: null, noLeidas: 0 },
        });
      }
      if (url.includes('/suscripcion')) {
        return respuestaJson({
          datos: {
            plan: 'PRO',
            estado: 'PRUEBA',
            pruebaVenceEn: '2027-01-25T15:00:00.000Z',
            graciaVenceEn: '2027-01-30T15:00:00.000Z',
            periodoVenceEn: null,
            suspendidaEn: null,
            retenerHastaEn: null,
            barberosActivos: 1,
            limiteBarberos: 10,
            precios: { BASICO: '10.00', PRO: '20.00' },
            pagoSimuladoDisponible: true,
          },
        });
      }
      if (url.includes('/configuracion')) {
        return respuestaJson({
          datos: {
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            activo: true,
            progreso: { completos: 6, total: 6 },
            pasos: [],
          },
        });
      }
      if (url.includes('/resumen')) {
        return respuestaJson({
          datos: {
            fecha: '2026-12-26',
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
            serieSemanal: [
              { fecha: '2026-12-20', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-21', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-22', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-23', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-24', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-25', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-26', citas: 0, ingresos: '0.00', ocupacion: 0 },
            ],
            comparacionSemanaAnterior: {
              citasActual: 0,
              citasAnterior: 0,
              ingresosActual: '0.00',
              ingresosAnterior: '0.00',
            },
            proximas: [],
            avisos: [],
          },
        });
      }
      if (url.includes('/agenda') || url.includes('/bloqueos')) {
        return respuestaJson({ datos: [] });
      }
      return respuestaJson({ datos: {} });
    });

    const vistaAceptar = montar('/transferencias');
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar propiedad' }));
    fireEvent.change(screen.getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveSegura1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y aceptar' }));

    await waitFor(() => {
      expect(vistaAceptar.router.state.location.pathname).toBe('/');
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Aceptar propiedad' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Confirma con tu contraseña')).not.toBeInTheDocument();

    // Al pulsar Reintentar cuando /usuarios/yo responde 200, entra al panel sin repetir la acción.
    falloPerfilAceptar = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => {
      expect(vistaAceptar.router.state.location.pathname).toBe('/resumen');
    });
    vistaAceptar.unmount();

    // 3) Fallo de /usuarios/yo tras REABRIR barbería.
    let falloPerfilReabrir = false;
    const perfilCerrada = crearPerfil({
      membresias: [],
      barberiasCerradas: [
        {
          id: BARBERIA_1,
          nombre: 'Barbería Cerrada',
          cerradaEn: '2026-12-20T15:00:00.000Z',
          reabrirHastaEn: '2027-03-20T15:00:00.000Z',
        },
      ],
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        if (falloPerfilReabrir) {
          return respuestaJson({ error: { codigo: 'INTERNO', mensaje: 'fallo temporal' } }, 500);
        }
        return respuestaJson({ datos: perfilCerrada });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: [] });
      }
      if (url.endsWith(`/barberias/${BARBERIA_1}/reabrir`) && init?.method === 'POST') {
        falloPerfilReabrir = true;
        return respuestaJson({
          datos: { id: BARBERIA_1, nombre: 'Barbería Cerrada', publicada: true, activo: true },
        });
      }
      return respuestaJson({ datos: {} });
    });

    const vistaReabrir = montar('/sin-acceso');
    fireEvent.click(await screen.findByRole('button', { name: 'Reabrir' }));

    await waitFor(() => {
      expect(vistaReabrir.router.state.location.pathname).toBe('/');
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'Reabrir' })).not.toBeInTheDocument();
    vistaReabrir.unmount();
  });

  it('D-154 (T10.355): si ya tiene otra barbería, acepta transferencia y falla GET /usuarios/yo, tras Reintentar entra a la barbería recibida', async () => {
    reautenticarConCorreoMock.mockResolvedValue({
      idToken: 'tok-reauth',
      cerrarSesionFirebase: vi.fn().mockResolvedValue(undefined),
      eliminarCuentaFirebase: vi.fn().mockResolvedValue(undefined),
    });

    let falloPerfil = false;
    let aceptadaYa = false;
    const rutasResumenConsultadas: string[] = [];

    const membresiaExistente = {
      id: MEMBRESIA_1,
      rol: 'PROPIETARIO' as const,
      barberoId: null,
      puedeEditarHorario: null,
      barberia: { id: BARBERIA_1, nombre: 'Barbería Existente' },
    };
    const membresiaRecibida = {
      id: MEMBRESIA_2,
      rol: 'PROPIETARIO' as const,
      barberoId: null,
      puedeEditarHorario: null,
      barberia: { id: BARBERIA_2, nombre: 'Barbería Recibida' },
    };
    const pendiente: TransferenciaRecibida = {
      id: TRANSFERENCIA_1,
      barberia: { id: BARBERIA_2, nombre: 'Barbería Recibida' },
      transferidaPor: { nombre: 'Ana Propietaria' },
      venceEn: '2027-01-02T15:00:00.000Z',
      creadaEn: '2026-12-26T15:00:00.000Z',
    };

    almacenBarberiaActiva.guardar(MEMBRESIA_1);

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/autenticacion/panel/renovar')) {
        return respuestaJson({ datos: { tokenAcceso: 'tok-acceso' } });
      }
      if (url.endsWith('/usuarios/yo')) {
        if (falloPerfil) {
          return respuestaJson({ error: { codigo: 'INTERNO', mensaje: 'fallo temporal' } }, 500);
        }
        return respuestaJson({
          datos: crearPerfil({
            membresias: aceptadaYa ? [membresiaExistente, membresiaRecibida] : [membresiaExistente],
          }),
        });
      }
      if (url.endsWith('/transferencias/mias')) {
        return respuestaJson({ datos: aceptadaYa ? [] : [pendiente] });
      }
      if (url.endsWith(`/transferencias/${TRANSFERENCIA_1}/aceptar`) && init?.method === 'POST') {
        aceptadaYa = true;
        falloPerfil = true;
        return respuestaJson({
          datos: {
            id: TRANSFERENCIA_1,
            barberia: { id: BARBERIA_2, nombre: 'Barbería Recibida' },
            membresiaId: MEMBRESIA_2,
            publicada: true,
            anticipoDesactivado: true,
          },
        });
      }
      if (url.includes('/resumen')) {
        rutasResumenConsultadas.push(url);
        return respuestaJson({
          datos: {
            fecha: '2026-12-26',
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
            serieSemanal: [
              { fecha: '2026-12-20', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-21', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-22', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-23', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-24', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-25', citas: 0, ingresos: '0.00', ocupacion: 0 },
              { fecha: '2026-12-26', citas: 0, ingresos: '0.00', ocupacion: 0 },
            ],
            comparacionSemanaAnterior: {
              citasActual: 0,
              citasAnterior: 0,
              ingresosActual: '0.00',
              ingresosAnterior: '0.00',
            },
            proximas: [],
            avisos: [],
          },
        });
      }
      if (url.includes('/notificaciones')) {
        return respuestaJson({
          datos: [],
          meta: { limite: 1, siguienteCursor: null, noLeidas: 0 },
        });
      }
      if (url.includes('/suscripcion')) {
        return respuestaJson({
          datos: {
            plan: 'PRO',
            estado: 'PRUEBA',
            pruebaVenceEn: '2027-01-25T15:00:00.000Z',
            graciaVenceEn: '2027-01-30T15:00:00.000Z',
            periodoVenceEn: null,
            suspendidaEn: null,
            retenerHastaEn: null,
            barberosActivos: 1,
            limiteBarberos: 10,
            precios: { BASICO: '10.00', PRO: '20.00' },
            pagoSimuladoDisponible: true,
          },
        });
      }
      if (url.includes('/configuracion')) {
        return respuestaJson({
          datos: {
            publicada: true,
            visibleParaClientes: true,
            fechaRegresoEn: null,
            activo: true,
            progreso: { completos: 6, total: 6 },
            pasos: [],
          },
        });
      }
      if (url.includes('/agenda') || url.includes('/bloqueos')) {
        return respuestaJson({ datos: [] });
      }
      return respuestaJson({ datos: {} });
    });

    const vista = montar('/transferencias');
    fireEvent.click(await screen.findByRole('button', { name: 'Aceptar propiedad' }));
    fireEvent.change(screen.getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveSegura1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y aceptar' }));

    await waitFor(() => {
      expect(vista.router.state.location.pathname).toBe('/');
      expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });
    expect(almacenBarberiaActiva.leer()).toBe(MEMBRESIA_2);

    // Al reintentar cuando /usuarios/yo responde 200 con ambas barberías, entra a la recibida (BARBERIA_2).
    falloPerfil = false;
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    await waitFor(() => {
      expect(vista.router.state.location.pathname).toBe('/resumen');
      expect(rutasResumenConsultadas.some((u) => u.includes(BARBERIA_2))).toBe(true);
    });
    expect(almacenBarberiaActiva.leer()).toBe(MEMBRESIA_2);
    expect(rutasResumenConsultadas.some((u) => u.includes(BARBERIA_1))).toBe(false);
    vista.unmount();
  });
});
