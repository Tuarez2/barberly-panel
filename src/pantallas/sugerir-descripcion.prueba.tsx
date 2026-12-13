// T8.49 (E4B.M, D-77, I1): boton "Sugerir descripcion" en el formulario de servicio (nuevo y
// editar) y en el de la barberia. El propietario edita antes de guardar; nunca guarda por su
// cuenta y si la IA falla o alcanza el limite mensual el flujo sigue sin bloquear.
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import '@/pruebas/mapa-falso';
import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const SERVICIO_ID = '00000000-0000-4000-8000-000000000401';

const GET_BARBERIA = `GET /barberias/${ID}`;
const PATCH_BARBERIA = `PATCH /barberias/${ID}`;
const POST_SUGERIR_BARBERIA = `POST /barberias/${ID}/sugerir-descripcion`;
const GET_SERVICIOS = `GET /barberias/${ID}/servicios`;
const POST_SERVICIO = `POST /barberias/${ID}/servicios`;
const PATCH_SERVICIO = `PATCH /barberias/${ID}/servicios/${SERVICIO_ID}`;
const POST_SUGERIR_SERVICIO = `POST /barberias/${ID}/servicios/sugerir-descripcion`;

const BARBERIA_BASE = {
  id: ID,
  nombre: 'Corte Fino',
  descripcion: 'Descripción actual.',
  direccion: 'Av. V. E. Estrada 412, Guayaquil',
  telefono: '+593991234567',
  urlPortada: null,
  latitud: null,
  longitud: null,
  abierta: false,
  horarios: [],
  cierres: [],
  zonaHoraria: 'America/Guayaquil',
  publicada: false,
  activo: true,
};

const SERVICIO_BASE = {
  id: SERVICIO_ID,
  barberiaId: ID,
  nombre: 'Corte clásico',
  descripcion: 'Descripción inicial',
  etiquetasEstilo: ['fade'],
  precio: '12.00',
  duracionMinutos: 30,
  activo: true,
  sinAnticipo: false,
};

describe('T8.49 (E4B.M, D-77): Sugerir descripcion en panel', () => {
  it('en Agregar servicio propone descripcion editable y nunca guarda por su cuenta', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(POST_SUGERIR_SERVICIO, () =>
      json({
        datos: { descripcion: 'Corte fade con degradado limpio y acabado prolijo.' },
      }),
    );
    api.responder(POST_SERVICIO, () => json({ datos: SERVICIO_BASE }, 201));

    renderizarPanel('/servicios/nuevo');

    const nombre = await screen.findByLabelText('Nombre');
    fireEvent.change(nombre, { target: { value: 'Corte fade' } });

    fireEvent.click(screen.getByRole('button', { name: 'Sugerir descripción' }));

    await screen.findByDisplayValue('Corte fade con degradado limpio y acabado prolijo.');
    const campoDescripcion = screen.getByLabelText('Descripción (opcional)') as HTMLTextAreaElement;

    // Nunca envio POST /servicios automaticamente.
    expect(api.solicitudes(POST_SERVICIO)).toHaveLength(0);

    // El propietario edita antes de guardar.
    fireEvent.change(campoDescripcion, { target: { value: 'Descripción editada por dueño' } });
    expect(campoDescripcion.value).toBe('Descripción editada por dueño');
  });

  it('en Editar servicio sugiere descripcion y al alcanzar limite no bloquea el guardado', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_SERVICIOS, () => json({ datos: [SERVICIO_BASE], meta: { total: 1 } }));
    api.responder(GET_BARBERIA, () => json({ datos: BARBERIA_BASE }));
    api.responder(POST_SUGERIR_SERVICIO, () =>
      errorApi('LIMITE_IA_ALCANZADO', 429, 'Límite alcanzado'),
    );
    api.responder(PATCH_SERVICIO, () =>
      json({
        datos: { ...SERVICIO_BASE, descripcion: 'Escrita manualmente' },
      }),
    );

    renderizarPanel(`/servicios/${SERVICIO_ID}`);

    await screen.findByDisplayValue('Corte clásico');
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir descripción' }));

    expect(
      await screen.findByText(/alcanzó el límite mensual de sugerencias con IA/i),
    ).toBeInTheDocument();

    const campoDescripcion = screen.getByLabelText('Descripción (opcional)');
    fireEvent.change(campoDescripcion, { target: { value: 'Escrita manualmente' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    await screen.findByDisplayValue('Escrita manualmente');
    expect(api.solicitudes(PATCH_SERVICIO)).toHaveLength(1);
  });

  it('en Datos de la barberia sugiere descripcion sin guardar y permite editar antes de guardar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () => json({ datos: BARBERIA_BASE }));
    api.responder(POST_SUGERIR_BARBERIA, () =>
      json({
        datos: {
          descripcion: 'Corte Fino, barbería en Guayaquil enfocada en cortes precisos y puntuales.',
        },
      }),
    );
    api.responder(PATCH_BARBERIA, () =>
      json({
        datos: {
          ...BARBERIA_BASE,
          descripcion: 'Descripción final ajustada.',
          membresia: { id: corteFino.id, rol: 'PROPIETARIO', estado: 'ACTIVO' },
        },
      }),
    );

    renderizarPanel('/barberia');

    await screen.findByDisplayValue('Corte Fino');
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir descripción' }));

    await screen.findByDisplayValue(
      'Corte Fino, barbería en Guayaquil enfocada en cortes precisos y puntuales.',
    );
    expect(api.solicitudes(PATCH_BARBERIA)).toHaveLength(0);

    const campoDescripcion = screen.getByLabelText('Descripción (opcional)');
    fireEvent.change(campoDescripcion, { target: { value: 'Descripción final ajustada.' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

    await screen.findByDisplayValue('Descripción final ajustada.');
    expect(api.solicitudes(PATCH_BARBERIA)).toHaveLength(1);
  });

  it('en Datos de la barberia ante fallo 503 muestra aviso breve y permite seguir trabajando', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () => json({ datos: BARBERIA_BASE }));
    api.responder(POST_SUGERIR_BARBERIA, () =>
      errorApi('IA_NO_DISPONIBLE', 503, 'IA no disponible'),
    );

    renderizarPanel('/barberia');

    await screen.findByDisplayValue('Corte Fino');
    fireEvent.click(screen.getByRole('button', { name: 'Sugerir descripción' }));

    expect(
      await screen.findByText(/No pudimos sugerir una descripción ahora/i),
    ).toBeInTheDocument();
    // La descripcion previa intacta y editable.
    expect(screen.getByDisplayValue('Descripción actual.')).toBeInTheDocument();
  });
});
