// Personal e invitaciones del panel (T2.11, ADM-03, ADM-04, ADM-06, ADM-12, RN-23, RN-24, RN-25,
// D-06, D-08, D-10, D-31, D-44, D-45, Hueco 9 de pantallas.md).
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ElementoPersonal, HorarioAtencion, ServicioGestion } from '@/api/contrato';
import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  sinRed,
} from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const GET_BARBERIA = `GET /barberias/${ID}`;
const GET_PERSONAL = `GET /barberias/${ID}/personal`;
const POST_INVITAR = `POST /barberias/${ID}/personal/invitaciones`;
const GET_SERVICIOS = `GET /barberias/${ID}/servicios`;
const GET_HORARIOS = `GET /barberias/${ID}/horarios`;
const PUT_HORARIOS = `PUT /barberias/${ID}/horarios`;

const MEMBRESIA_PROP = '6f1c2a40-0000-4000-8000-000000000701';
const MEMBRESIA_CARLOS = '6f1c2a40-0000-4000-8000-000000000702';
const MEMBRESIA_DIEGO = '6f1c2a40-0000-4000-8000-000000000703';
const MEMBRESIA_MARIO = '6f1c2a40-0000-4000-8000-000000000704';
const MEMBRESIA_ERNESTO = '6f1c2a40-0000-4000-8000-000000000705';
const BARBERO_CARLOS = '6f1c2a40-0000-4000-8000-000000000802';
const BARBERO_MARIO = '6f1c2a40-0000-4000-8000-000000000804';
const SERVICIO_CORTE = '6f1c2a40-0000-4000-8000-000000000601';
const SERVICIO_BARBA = '6f1c2a40-0000-4000-8000-000000000602';

const serviciosCatalogo: ServicioGestion[] = [
  {
    id: SERVICIO_CORTE,
    nombre: 'Corte clásico',
    descripcion: null,
    etiquetasEstilo: ['fade'],
    precio: '10.00',
    duracionMinutos: 30,
    activo: true,
  },
  {
    id: SERVICIO_BARBA,
    nombre: 'Barba',
    descripcion: null,
    etiquetasEstilo: [],
    precio: '6.00',
    duracionMinutos: 15,
    activo: false,
  },
];

const personalBase: ElementoPersonal[] = [
  {
    membresiaId: MEMBRESIA_PROP,
    rol: 'PROPIETARIO',
    estado: 'ACTIVO',
    usuario: { nombre: 'Ana Pérez', correo: 'ana@correo.com' },
    barbero: null,
    citasFuturas: 0,
  },
  {
    membresiaId: MEMBRESIA_CARLOS,
    rol: 'BARBERO',
    estado: 'ACTIVO',
    usuario: { nombre: 'Carlos López', correo: 'carlos@correo.com' },
    barbero: {
      id: BARBERO_CARLOS,
      nombreVisible: 'Carlos',
      urlFoto: null,
      puedeEditarHorario: false,
      servicios: [SERVICIO_CORTE],
    },
    citasFuturas: 2,
  },
  {
    membresiaId: MEMBRESIA_DIEGO,
    rol: 'BARBERO',
    estado: 'INVITADO',
    usuario: { nombre: 'Diego Ruiz', correo: 'diego@correo.com' },
    barbero: null,
    citasFuturas: 0,
  },
  {
    membresiaId: MEMBRESIA_MARIO,
    rol: 'BARBERO',
    estado: 'INACTIVO',
    usuario: { nombre: 'Mario Vega', correo: 'mario@correo.com' },
    barbero: {
      id: BARBERO_MARIO,
      nombreVisible: 'Mario',
      urlFoto: null,
      puedeEditarHorario: false,
      servicios: [],
    },
    citasFuturas: 0,
  },
  {
    membresiaId: MEMBRESIA_ERNESTO,
    rol: 'BARBERO',
    estado: 'INACTIVO',
    usuario: { nombre: 'Ernesto Cruz', correo: 'ernesto@correo.com' },
    barbero: null,
    citasFuturas: 0,
  },
];

const horarioGeneralLunes: HorarioAtencion = {
  barberoId: null,
  diaSemana: 1,
  horaApertura: '09:00',
  horaCierre: '18:00',
  inicioPausa: '13:00',
  finPausa: '14:00',
};

function configurarBase(
  personal: ElementoPersonal[] = personalBase,
  horarios: HorarioAtencion[] = [horarioGeneralLunes],
) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_BARBERIA, () =>
    json({
      datos: { id: ID, nombre: 'Corte Fino', publicada: true, zonaHoraria: 'America/Guayaquil' },
    }),
  );
  api.responder(GET_PERSONAL, () =>
    json({ datos: personal, meta: { pagina: 1, limite: 50, total: personal.length } }),
  );
  api.responder(GET_SERVICIOS, () =>
    json({ datos: serviciosCatalogo, meta: { total: serviciosCatalogo.length } }),
  );
  api.responder(GET_HORARIOS, () => json({ datos: horarios }));
  return api;
}

describe('Personal e invitaciones del panel (ADM-04, D-10)', () => {
  it('ADM-04: desde Gestion abre Personal agrupado por activos, invitados e inactivos', async () => {
    configurarBase();
    const { enrutador } = renderizarPanel('/gestion');

    fireEvent.click(await screen.findByRole('link', { name: /Personal/ }));
    await screen.findByRole('heading', { name: 'Personal' });
    expect(rutaActual(enrutador)).toBe('/gestion/personal');

    const activos = await screen.findByRole('region', { name: 'Activos' });
    expect(within(activos).getByText('Ana Pérez')).toBeInTheDocument();
    expect(within(activos).getByText('Carlos')).toBeInTheDocument();
    expect(within(activos).getByText(/1 servicio · 2 citas futuras/)).toBeInTheDocument();

    const invitados = screen.getByRole('region', { name: 'Invitaciones pendientes' });
    expect(within(invitados).getByText('Diego Ruiz')).toBeInTheDocument();

    const inactivos = screen.getByRole('region', { name: 'Inactivos' });
    expect(within(inactivos).getByText('Mario')).toBeInTheDocument();
    expect(within(inactivos).getByText('Ernesto Cruz')).toBeInTheDocument();
  });

  it('muestra error y permite reintentar cuando falla la carga de personal', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_PERSONAL, sinRed, () =>
      json({ datos: personalBase, meta: { pagina: 1, limite: 50, total: personalBase.length } }),
    );
    renderizarPanel('/gestion/personal');

    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos cargar el personal/);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Carlos')).toBeInTheDocument();
  });

  it('HU-ADM-03, D-45: valida el correo, envia invitacion y vuelve a Personal con aviso neutro', async () => {
    const api = configurarBase();
    api.responder(POST_INVITAR, () => json({ datos: { correo: 'nuevo@correo.com' } }, 201));
    const { enrutador } = renderizarPanel('/gestion/personal/invitar');

    const enviar = await screen.findByRole('button', { name: 'Enviar invitación' });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'no-es-correo' },
    });
    fireEvent.click(enviar);
    expect(await screen.findByText('Escribe un correo válido')).toBeInTheDocument();
    expect(api.solicitudes(POST_INVITAR)).toHaveLength(0);

    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: '  NUEVO@Correo.com ' },
    });
    fireEvent.click(enviar);

    await screen.findByRole('heading', { name: 'Personal' });
    expect(rutaActual(enrutador)).toBe('/gestion/personal');
    expect(api.solicitudes(POST_INVITAR)[0]?.cuerpo).toEqual({ correo: 'nuevo@correo.com' });
    expect(
      screen.getByText(/Registramos la invitación para nuevo@correo\.com/),
    ).toBeInTheDocument();
  });

  it('D-15: muestra DEMASIADAS_SOLICITUDES al superar el limite de invitaciones', async () => {
    const api = configurarBase();
    api.responder(POST_INVITAR, () => errorApi('DEMASIADAS_SOLICITUDES', 429));
    renderizarPanel('/gestion/personal/invitar');

    fireEvent.change(await screen.findByLabelText('Correo electrónico'), {
      target: { value: 'nuevo@correo.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar invitación' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Demasiados intentos/);
  });
});

describe('Detalle de personal, servicios, foto y estado (ADM-03, ADM-04, ADM-12, RN-23, RN-25)', () => {
  it('ADM-03, ADM-12: edita nombreVisible, puedeEditarHorario y serviciosIds del barbero', async () => {
    const patchRuta = `PATCH /barberias/${ID}/personal/${MEMBRESIA_CARLOS}`;
    const api = configurarBase();
    api.responder(patchRuta, () =>
      json({
        datos: {
          ...personalBase[1],
          barbero: {
            ...personalBase[1]!.barbero!,
            nombreVisible: 'Carlos M.',
            puedeEditarHorario: true,
            servicios: [SERVICIO_CORTE, SERVICIO_BARBA],
          },
        },
      }),
    );
    renderizarPanel(`/gestion/personal/${MEMBRESIA_CARLOS}`);

    expect(await screen.findByText('Tiene 2 citas futuras agendadas.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /citas/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Nombre visible'), {
      target: { value: 'Carlos M.' },
    });
    fireEvent.click(screen.getByLabelText('Puede editar su horario desde la app'));
    fireEvent.click(screen.getByRole('button', { name: /Barba/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(await screen.findByText('Los cambios del barbero se guardaron.')).toBeInTheDocument();
    expect(api.solicitudes(patchRuta)[0]?.cuerpo).toEqual({
      nombreVisible: 'Carlos M.',
      puedeEditarHorario: true,
      serviciosIds: [SERVICIO_CORTE, SERVICIO_BARBA],
    });
  });

  it('ADM-01: sube y quita la foto del barbero y rechaza tipos no validos en el navegador', async () => {
    const fotoRuta = `PUT /barberias/${ID}/barberos/${BARBERO_CARLOS}/foto`;
    const borrarRuta = `DELETE /barberias/${ID}/barberos/${BARBERO_CARLOS}/foto`;
    const conFoto: ElementoPersonal = {
      ...personalBase[1]!,
      barbero: { ...personalBase[1]!.barbero!, urlFoto: 'http://api.prueba/archivos/carlos.jpg' },
    };
    const api = configurarBase();
    api.responder(
      GET_PERSONAL,
      () =>
        json({ datos: personalBase, meta: { pagina: 1, limite: 50, total: personalBase.length } }),
      () =>
        json({
          datos: [personalBase[0]!, conFoto],
          meta: { pagina: 1, limite: 50, total: 2 },
        }),
      () =>
        json({ datos: personalBase, meta: { pagina: 1, limite: 50, total: personalBase.length } }),
    );
    api.responder(fotoRuta, () =>
      json({ datos: { urlFoto: 'http://api.prueba/archivos/carlos.jpg' } }),
    );
    api.responder(borrarRuta, () => new Response(null, { status: 204 }));
    renderizarPanel(`/gestion/personal/${MEMBRESIA_CARLOS}`);

    const entrada = await screen.findByLabelText('Elegir foto del barbero');
    fireEvent.change(entrada, {
      target: { files: [new File(['gif'], 'foto.gif', { type: 'image/gif' })] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/JPEG o PNG/);
    expect(api.solicitudes(fotoRuta)).toHaveLength(0);

    fireEvent.change(entrada, {
      target: { files: [new File(['jpg'], 'carlos.jpg', { type: 'image/jpeg' })] },
    });
    expect(await screen.findByText('La foto del barbero se actualizó.')).toBeInTheDocument();
    expect(api.solicitudes(fotoRuta)).toHaveLength(1);

    fireEvent.click(await screen.findByRole('button', { name: 'Quitar foto' }));
    expect(await screen.findByText('Quitamos la foto del barbero.')).toBeInTheDocument();
    expect(api.solicitudes(borrarRuta)).toHaveLength(1);
  });

  it('RN-25, PO-10: al desactivar con BARBERO_CON_CITAS muestra las citas futuras de detalles', async () => {
    const patchRuta = `PATCH /barberias/${ID}/personal/${MEMBRESIA_CARLOS}`;
    const api = configurarBase();
    api.responder(patchRuta, () =>
      errorApi('BARBERO_CON_CITAS', 409, [
        { id: 'c1', iniciaEn: '2026-12-03T15:00:00.000Z' },
        { id: 'c2', iniciaEn: '2026-12-04T16:30:00.000Z' },
      ]),
    );
    renderizarPanel(`/gestion/personal/${MEMBRESIA_CARLOS}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/citas futuras/);
    expect(screen.getByText('Citas futuras que impiden desactivar')).toBeInTheDocument();
    expect(await screen.findByText(/10:00/)).toBeInTheDocument();
    expect(screen.getByText(/11:30/)).toBeInTheDocument();
  });

  it('D-08: para propietario oculta campos de barbero y muestra ULTIMO_PROPIETARIO', async () => {
    const patchRuta = `PATCH /barberias/${ID}/personal/${MEMBRESIA_PROP}`;
    const api = configurarBase();
    api.responder(patchRuta, () => errorApi('ULTIMO_PROPIETARIO', 409));
    renderizarPanel(`/gestion/personal/${MEMBRESIA_PROP}`);

    await screen.findByRole('heading', { name: 'Ana Pérez' });
    expect(screen.queryByLabelText('Nombre visible')).not.toBeInTheDocument();
    expect(screen.queryByText('Horario propio')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/al menos un propietario activo/);
  });

  it('D-06: cancela invitacion pendiente, reactiva inactivo con perfil y ofrece reinvitar sin perfil', async () => {
    const patchDiego = `PATCH /barberias/${ID}/personal/${MEMBRESIA_DIEGO}`;
    const apiDiego = configurarBase();
    apiDiego.responder(patchDiego, () =>
      json({ datos: { ...personalBase[2], estado: 'INACTIVO' } }),
    );
    const { unmount } = renderizarPanel(`/gestion/personal/${MEMBRESIA_DIEGO}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar invitación' }));
    expect(await screen.findByText('Cancelamos la invitación.')).toBeInTheDocument();
    expect(apiDiego.solicitudes(patchDiego)[0]?.cuerpo).toEqual({ estado: 'INACTIVO' });
    unmount();

    const patchMario = `PATCH /barberias/${ID}/personal/${MEMBRESIA_MARIO}`;
    const apiMario = configurarBase();
    apiMario.responder(patchMario, () => json({ datos: { ...personalBase[3], estado: 'ACTIVO' } }));
    const vistaMario = renderizarPanel(`/gestion/personal/${MEMBRESIA_MARIO}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar' }));
    expect(await screen.findByText('La membresía volvió a estar activa.')).toBeInTheDocument();
    expect(apiMario.solicitudes(patchMario)[0]?.cuerpo).toEqual({ estado: 'ACTIVO' });
    vistaMario.unmount();

    configurarBase();
    renderizarPanel(`/gestion/personal/${MEMBRESIA_ERNESTO}`);
    expect(await screen.findByRole('link', { name: /Enviar nueva invitación/ })).toHaveAttribute(
      'href',
      '/gestion/personal/invitar',
    );
  });
});

describe('Horario propio del barbero en el panel (ADM-06, D-31, D-44, Hueco 9)', () => {
  it('D-31, D-44: avisa sin horario propio, edita un dia con barberoId y muestra citas afectadas', async () => {
    const api = configurarBase(personalBase, [horarioGeneralLunes]);
    api.responder(PUT_HORARIOS, () =>
      json({
        datos: {
          horarios: [
            {
              barberoId: BARBERO_CARLOS,
              diaSemana: 1,
              horaApertura: '09:00',
              horaCierre: '17:00',
              inicioPausa: null,
              finPausa: null,
            },
          ],
          citasAfectadas: [
            {
              id: '6f1c2a40-0000-4000-8000-000000000901',
              iniciaEn: '2026-12-07T22:30:00.000Z',
              terminaEn: '2026-12-07T23:00:00.000Z',
              barbero: { id: BARBERO_CARLOS, nombreVisible: 'Carlos' },
              servicio: { id: SERVICIO_CORTE, nombre: 'Corte clásico' },
            },
          ],
        },
      }),
    );
    const { enrutador } = renderizarPanel(`/gestion/personal/${MEMBRESIA_CARLOS}`);

    expect(await screen.findByText(/Aún no tiene horario propio/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Editar Lunes del barbero' }));

    await screen.findByRole('heading', { name: 'Carlos · Lunes' });
    expect(rutaActual(enrutador)).toBe(`/gestion/personal/${MEMBRESIA_CARLOS}/horarios/lunes`);
    expect(
      screen.getByText(/Horario de la barbería este día: 09:00 – 18:00 · Pausa 13:00 – 14:00/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Trabaja este día'));
    fireEvent.change(screen.getByLabelText('Cierre'), { target: { value: '17:00' } });
    fireEvent.click(screen.getByLabelText('Con pausa'));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar horario' }));

    await screen.findByRole('heading', { name: 'Carlos' });
    expect(rutaActual(enrutador)).toBe(`/gestion/personal/${MEMBRESIA_CARLOS}`);
    expect(api.solicitudes(PUT_HORARIOS)[0]?.cuerpo).toEqual({
      barberoId: BARBERO_CARLOS,
      horarios: [
        {
          diaSemana: 1,
          horaApertura: '09:00',
          horaCierre: '17:00',
          inicioPausa: '13:00',
          finPausa: '14:00',
        },
      ],
    });
    expect(screen.getByText('Citas fuera del nuevo horario')).toBeInTheDocument();
    expect(await screen.findByText('Corte clásico con Carlos')).toBeInTheDocument();
  });

  it('RN-05: muestra FUERA_DE_HORARIO cuando el horario del barbero excede el de la barberia', async () => {
    const api = configurarBase(personalBase, [horarioGeneralLunes]);
    api.responder(PUT_HORARIOS, () => errorApi('FUERA_DE_HORARIO', 422));
    renderizarPanel(`/gestion/personal/${MEMBRESIA_CARLOS}/horarios/lunes`);

    fireEvent.click(await screen.findByLabelText('Trabaja este día'));
    fireEvent.change(screen.getByLabelText('Cierre'), { target: { value: '20:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar horario' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /fuera del horario de atención de la barbería/,
    );
  });
});
