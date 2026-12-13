import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const BARBERIA_ID = corteFino.barberia.id;
const RUTA_LISTADO = `GET /barberias/${BARBERIA_ID}/resenas`;
const BARBERO_CARLOS = '00000000-0000-4000-8000-000000000301';
const BARBERO_LUIS = '00000000-0000-4000-8000-000000000302';

function metaResenas(cambios: Record<string, unknown> = {}) {
  return {
    pagina: 1,
    limite: 10,
    total: 1,
    promedio: '5.00',
    totalResenas: 1,
    distribucion: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 1 },
    porBarbero: [
      { barberoId: BARBERO_CARLOS, nombreVisible: 'Carlos', promedio: '5.00', total: 1 },
    ],
    ...cambios,
  };
}

function crearResena(indice: number, cambios: Record<string, unknown> = {}) {
  const id = `00000000-0000-4000-8000-00000000090${indice}`;
  return {
    id,
    citaId: `00000000-0000-4000-8000-00000000080${indice}`,
    calificacion: 5,
    comentario: `Excelente atención #${indice}`,
    autor: 'Mateo V.',
    barbero: { id: BARBERO_CARLOS, nombreVisible: 'Carlos' },
    servicio: { id: '00000000-0000-4000-8000-000000000401', nombre: 'Corte clásico' },
    esPropia: false,
    editableHastaEn: null,
    creadoEn: '2026-12-02T15:00:00.000Z',
    actualizadoEn: '2026-12-02T15:00:00.000Z',
    ...cambios,
  };
}

async function abrirMenuYReportar(autor = 'Mateo V.') {
  const botonMenu = await screen.findByRole('button', {
    name: `Acciones para la reseña de ${autor}`,
  });
  botonMenu.focus();
  fireEvent.click(botonMenu);
  const botonReportar = await screen.findByRole('button', { name: `Reportar reseña de ${autor}` });
  fireEvent.click(botonReportar);
  return botonMenu;
}

describe('T8.17 y T8.63 (/resenas, E4B.F, E4B.P, D-57)', () => {
  it('muestra resumen con distribución, por barbero, tabla paginada y navega a la pagina 2', async () => {
    const api = conSesionGuardada(propietario);
    const meta12 = metaResenas({
      total: 12,
      promedio: '4.50',
      totalResenas: 12,
      distribucion: { '1': 0, '2': 1, '3': 1, '4': 4, '5': 6 },
      porBarbero: [
        { barberoId: BARBERO_CARLOS, nombreVisible: 'Carlos', promedio: '4.75', total: 8 },
        { barberoId: BARBERO_LUIS, nombreVisible: 'Luis', promedio: '4.00', total: 4 },
      ],
    });
    api.responder(
      RUTA_LISTADO,
      () =>
        json({
          datos: [
            crearResena(1, { calificacion: 5 }),
            crearResena(2, { calificacion: 4, comentario: null }),
          ],
          meta: meta12,
        }),
      () =>
        json({
          datos: [crearResena(3, { autor: 'Cliente de Barlis', comentario: 'Muy bien' })],
          meta: { ...meta12, pagina: 2 },
        }),
    );

    renderizarPanel('/resenas');

    expect(await screen.findByText('4.5')).toBeInTheDocument();
    expect(screen.getByText(/12 reseñas/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Distribución' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Carlos · 4.8 ★ (8)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Luis · 4.0 ★ (4)' })).toBeInTheDocument();
    expect(screen.getByText('Excelente atención #1')).toBeInTheDocument();
    expect(screen.getByText('Sin comentario')).toBeInTheDocument();
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(await screen.findByText('Cliente de Barlis')).toBeInTheDocument();
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  });

  it('T8.63: filtra por barbero y por estrellas consultando al servidor sin limite=50', async () => {
    const api = conSesionGuardada(propietario);
    const urlsPedidas: string[] = [];
    const metaBase = metaResenas({
      total: 2,
      promedio: '4.50',
      totalResenas: 2,
      distribucion: { '1': 0, '2': 0, '3': 0, '4': 1, '5': 1 },
      porBarbero: [
        { barberoId: BARBERO_CARLOS, nombreVisible: 'Carlos', promedio: '5.00', total: 1 },
        { barberoId: BARBERO_LUIS, nombreVisible: 'Luis', promedio: '4.00', total: 1 },
      ],
    });
    api.responder(RUTA_LISTADO, () => {
      const ultimaUrl = String(api.fetch.mock.calls.at(-1)?.[0] ?? '');
      urlsPedidas.push(ultimaUrl);
      const url = new URL(ultimaUrl);
      const filtrado =
        url.searchParams.get('barberoId') === BARBERO_LUIS &&
        url.searchParams.get('calificacion') === '4';
      return json({
        datos: filtrado
          ? [
              crearResena(2, {
                calificacion: 4,
                autor: 'Sofía P.',
                barbero: { id: BARBERO_LUIS, nombreVisible: 'Luis' },
              }),
            ]
          : [crearResena(1)],
        meta: filtrado ? { ...metaBase, total: 1 } : metaBase,
      });
    });

    renderizarPanel('/resenas');
    await screen.findByText('Excelente atención #1');

    fireEvent.click(screen.getByRole('button', { name: 'Luis · 4.0 ★ (1)' }));
    const grupoEstrellas = screen.getByRole('group', { name: 'Filtrar por estrellas' });
    fireEvent.click(within(grupoEstrellas).getByRole('button', { name: '4 ★' }));

    expect(await screen.findByText('Sofía P.')).toBeInTheDocument();
    const ultima = new URL(urlsPedidas.at(-1)!);
    expect(ultima.searchParams.get('barberoId')).toBe(BARBERO_LUIS);
    expect(ultima.searchParams.get('calificacion')).toBe('4');
    expect(ultima.searchParams.get('limite')).toBe('10');
  });

  it('valida motivo (5 a 300 chars) y reporta una resena desde el menú "⋯"', async () => {
    const resena = crearResena(1);
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_LISTADO, () =>
      json({
        datos: [resena],
        meta: metaResenas(),
      }),
    );
    api.responder(`POST /barberias/${BARBERIA_ID}/resenas/${resena.id}/reportar`, () =>
      json(
        {
          datos: {
            id: '00000000-0000-4000-8000-000000000999',
            resenaId: resena.id,
            motivo: 'Comentario ofensivo hacia el barbero',
            estado: 'PENDIENTE',
            creadoEn: '2026-12-03T10:00:00.000Z',
          },
        },
        201,
      ),
    );

    renderizarPanel('/resenas');
    await abrirMenuYReportar();

    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Motivo del reporte'), {
      target: { value: 'abc' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Enviar reporte' }));
    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(/al menos 5 caracteres/i);

    fireEvent.change(within(dialogo).getByLabelText('Motivo del reporte'), {
      target: { value: 'Comentario ofensivo hacia el barbero' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Enviar reporte' }));

    expect(
      await screen.findByText(
        'Recibimos tu reporte. La reseña quedó registrada para revisión manual.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ante RESENA_YA_REPORTADA muestra "Ya reportaste esta reseña" sin tratarlo como fallo', async () => {
    const resena = crearResena(1);
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_LISTADO, () =>
      json({
        datos: [resena],
        meta: metaResenas(),
      }),
    );
    api.responder(`POST /barberias/${BARBERIA_ID}/resenas/${resena.id}/reportar`, () =>
      errorApi('RESENA_YA_REPORTADA', 409),
    );

    renderizarPanel('/resenas');
    await abrirMenuYReportar();

    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Motivo del reporte'), {
      target: { value: 'Comentario ofensivo repetido' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Enviar reporte' }));

    expect((await screen.findAllByText('Ya reportaste esta reseña')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('el dialogo de reportar atrapa el foco, cierra con Escape y devuelve el foco al menú "⋯"', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_LISTADO, () =>
      json({
        datos: [crearResena(1)],
        meta: metaResenas(),
      }),
    );

    renderizarPanel('/resenas');
    const botonMenu = await abrirMenuYReportar();

    const dialogo = await screen.findByRole('dialog', { name: 'Reportar reseña' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(dialogo, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(botonMenu).toHaveFocus());
  });

  it('sin reseñas muestra el vacio con Star y sin tabla', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_LISTADO, () =>
      json({
        datos: [],
        meta: metaResenas({
          total: 0,
          promedio: '0.00',
          totalResenas: 0,
          distribucion: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
          porBarbero: [],
        }),
      }),
    );

    renderizarPanel('/resenas');
    expect(await screen.findByText('Aún no hay reseñas')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Volver/ })).not.toBeInTheDocument();
  });

  it('solo el propietario accede a /resenas', async () => {
    conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    renderizarPanel('/resenas');

    expect(
      await screen.findByRole('heading', { name: 'Este panel es para propietarios' }),
    ).toBeInTheDocument();
  });
});
