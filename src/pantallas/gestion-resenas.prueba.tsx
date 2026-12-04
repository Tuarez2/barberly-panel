import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const BARBERIA_ID = corteFino.barberia.id;
const RUTA_LISTADO = `GET /barberias/${BARBERIA_ID}/resenas`;

function crearResena(indice: number, cambios: Record<string, unknown> = {}) {
  const id = `00000000-0000-4000-8000-00000000090${indice}`;
  return {
    id,
    citaId: `00000000-0000-4000-8000-00000000080${indice}`,
    calificacion: 5,
    comentario: `Excelente atención #${indice}`,
    autor: 'Mateo V.',
    barbero: { id: '00000000-0000-4000-8000-000000000301', nombreVisible: 'Carlos' },
    servicio: { id: '00000000-0000-4000-8000-000000000401', nombre: 'Corte clásico' },
    esPropia: false,
    editableHastaEn: null,
    creadoEn: '2026-12-02T15:00:00.000Z',
    actualizadoEn: '2026-12-02T15:00:00.000Z',
    ...cambios,
  };
}

describe('T8.17 (/gestion/resenas, E4B.F, D-57)', () => {
  it('muestra resumen, tabla paginada en solo lectura y navega a la pagina 2', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(
      RUTA_LISTADO,
      () =>
        json({
          datos: [
            crearResena(1, { calificacion: 5 }),
            crearResena(2, { calificacion: 4, comentario: null }),
          ],
          meta: { pagina: 1, limite: 10, total: 12, promedio: '4.50', totalResenas: 12 },
        }),
      () =>
        json({
          datos: [crearResena(3, { autor: 'Cliente de Barberly', comentario: 'Muy bien' })],
          meta: { pagina: 2, limite: 10, total: 12, promedio: '4.50', totalResenas: 12 },
        }),
    );

    renderizarPanel('/gestion/resenas');

    expect(await screen.findByText('4.5')).toBeInTheDocument();
    expect(screen.getByText(/12 reseñas/)).toBeInTheDocument();
    expect(screen.getByText('Excelente atención #1')).toBeInTheDocument();
    expect(screen.getByText('Sin comentario')).toBeInTheDocument();
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('Cliente de Barberly')).toBeInTheDocument();
    expect(screen.getByText('Página 2 de 2')).toBeInTheDocument();
  });

  it('valida motivo (5 a 300 chars) y reporta una resena con dialogo', async () => {
    const resena = crearResena(1);
    const api = conSesionGuardada(propietario);
    api.responder(RUTA_LISTADO, () =>
      json({
        datos: [resena],
        meta: { pagina: 1, limite: 10, total: 1, promedio: '5.00', totalResenas: 1 },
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

    renderizarPanel('/gestion/resenas');
    fireEvent.click(await screen.findByRole('button', { name: 'Reportar' }));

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
        meta: { pagina: 1, limite: 10, total: 1, promedio: '5.00', totalResenas: 1 },
      }),
    );
    api.responder(`POST /barberias/${BARBERIA_ID}/resenas/${resena.id}/reportar`, () =>
      errorApi('RESENA_YA_REPORTADA', 409),
    );

    renderizarPanel('/gestion/resenas');
    fireEvent.click(await screen.findByRole('button', { name: 'Reportar' }));

    const dialogo = screen.getByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Motivo del reporte'), {
      target: { value: 'Comentario ofensivo repetido' },
    });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Ya reportaste esta reseña');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('solo el propietario accede a /gestion/resenas', async () => {
    conSesionGuardada(perfilCon([membresia('BARBERO', 'Corte Fino', 1)]));
    renderizarPanel('/gestion/resenas');

    expect(
      await screen.findByRole('heading', { name: 'Este panel es para propietarios' }),
    ).toBeInTheDocument();
  });
});
