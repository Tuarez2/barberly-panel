// E4D.B, T10.8 (ADM-11, PNL-02, D-69): página /clientes-inactivos del panel web.
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { urlWhatsapp } from '@/api/clientes-inactivos';
import type { ClienteInactivo } from '@/api/contrato';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;

const DIEGO: ClienteInactivo = {
  clave: 'u:11111111-1111-4111-8111-111111111111',
  nombre: 'Diego Vera',
  telefono: '+593991112233',
  ultimoCorte: {
    fecha: '2026-11-05T15:00:00.000Z',
    servicio: { id: '22222222-2222-4222-8222-222222222222', nombre: 'Corte clásico' },
    barbero: { id: '33333333-3333-4333-8333-333333333333', nombreVisible: 'Carlos' },
  },
  barberoHabitual: { id: '33333333-3333-4333-8333-333333333333', nombreVisible: 'Carlos' },
  intervaloDias: 14,
  diasSinVenir: 31,
};

const MATEO: ClienteInactivo = {
  clave: 't:abcdef1234567890',
  nombre: 'Mateo Sin Teléfono',
  telefono: null,
  ultimoCorte: {
    fecha: '2026-10-07T15:00:00.000Z',
    servicio: { id: '22222222-2222-4222-8222-222222222223', nombre: 'Barba' },
    barbero: { id: '33333333-3333-4333-8333-333333333334', nombreVisible: 'Luis' },
  },
  barberoHabitual: { id: '33333333-3333-4333-8333-333333333334', nombreVisible: 'Luis' },
  intervaloDias: 28,
  diasSinVenir: 60,
};

function configurarBase() {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}/configuracion`, () =>
    json({
      datos: {
        publicada: true,
        activo: true,
        progreso: { completos: 4, total: 4 },
        pasos: [],
      },
    }),
  );
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, nombre: 'Corte Fino', zonaHoraria: 'America/Guayaquil' } }),
  );
  return api;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Clientes que no vuelven (E4D.B, T10.8)', () => {
  it('urlWhatsapp limpia símbolos y codifica el mensaje', () => {
    expect(urlWhatsapp('+593 99-111-2233', 'Hola Diego!')).toBe(
      'https://wa.me/593991112233?text=Hola%20Diego!',
    );
  });

  it('carga orden recientes por defecto, permite cambiar a mas_dias y abre WhatsApp con mensaje editable', async () => {
    const api = configurarBase();
    const ordenesPedidas: string[] = [];
    api.responder(`GET /barberias/${ID}/clientes/inactivos`, () => {
      const ultimaUrl = String(api.fetch.mock.calls.at(-1)?.[0] ?? 'http://api.prueba');
      const orden = new URL(ultimaUrl).searchParams.get('orden') ?? 'recientes';
      ordenesPedidas.push(orden);
      const datos = orden === 'mas_dias' ? [MATEO, DIEGO] : [DIEGO, MATEO];
      return json({ datos, meta: { pagina: 1, limite: 20, total: 2 } });
    });

    const spyOpen = vi.spyOn(window, 'open').mockReturnValue(null);

    renderizarPanel('/clientes-inactivos');

    const filaDiego = await screen.findByTestId(`fila-inactivo-${DIEGO.clave}`);
    expect(
      screen.getByRole('heading', { level: 1, name: 'Clientes: Por recuperar' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('orden-recientes')).not.toHaveAttribute('data-variant', 'default');
    expect(within(filaDiego).getByText('Diego Vera')).toBeInTheDocument();
    expect(within(filaDiego).getByText('Corte clásico')).toBeInTheDocument();
    expect(within(filaDiego).getByText('31 días')).toBeInTheDocument();
    expect(within(filaDiego).getByText('Carlos')).toBeInTheDocument();
    expect(ordenesPedidas).toEqual(['recientes']);

    // Cliente sin telefono tiene el boton deshabilitado.
    expect(screen.getByTestId(`whatsapp-${MATEO.clave}`)).toBeDisabled();

    // Cambiar orden a "Más días sin venir" vuelve a consultar con orden=mas_dias.
    fireEvent.click(screen.getByTestId('orden-mas-dias'));
    await screen.findByTestId(`fila-inactivo-${MATEO.clave}`);
    expect(ordenesPedidas).toEqual(['recientes', 'mas_dias']);

    // Abrir diálogo de WhatsApp, editar el mensaje y abrir wa.me.
    fireEvent.click(screen.getByTestId(`whatsapp-${DIEGO.clave}`));
    const campo = await screen.findByTestId('campo-mensaje-whatsapp');
    expect(campo).toHaveValue(
      'Hola Diego Vera, te extrañamos en Corte Fino. ¿Te reservamos un turno?',
    );

    fireEvent.change(campo, { target: { value: 'Hola Diego, tenemos espacio hoy a las 5.' } });
    fireEvent.click(screen.getByTestId('boton-abrir-whatsapp'));

    expect(spyOpen).toHaveBeenCalledWith(
      'https://wa.me/593991112233?text=Hola%20Diego%2C%20tenemos%20espacio%20hoy%20a%20las%205.',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('muestra el estado vacío cuando no hay clientes inactivos', async () => {
    const api = configurarBase();
    api.responder(`GET /barberias/${ID}/clientes/inactivos`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 20, total: 0 } }),
    );

    renderizarPanel('/clientes-inactivos');
    expect(
      await screen.findByText('Todos tus clientes habituales están al día.'),
    ).toBeInTheDocument();
  });
});
