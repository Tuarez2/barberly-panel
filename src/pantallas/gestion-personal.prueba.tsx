// Personal e invitaciones del panel (T2.11, ADM-03, ADM-04, ADM-06, ADM-12, RN-23, RN-24, RN-25,
// D-06, D-08, D-10, D-31, D-44, D-45, Hueco 9 de pantallas.md).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
    sinAnticipo: false,
  },
  {
    id: SERVICIO_BARBA,
    nombre: 'Barba',
    descripcion: null,
    etiquetasEstilo: [],
    precio: '6.00',
    duracionMinutos: 15,
    activo: false,
    sinAnticipo: false,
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
  it('ADM-04, T8.64: desde el menu abre Equipo con acciones visibles por fila y perfil con calificación/trabajos', async () => {
    const api = configurarBase();
    api.responder(`GET /barberias/${ID}/barberos`, () =>
      json({
        datos: [
          {
            id: BARBERO_CARLOS,
            nombreVisible: 'Carlos',
            urlFoto: null,
            servicios: [SERVICIO_CORTE],
            calificacionPromedio: '4.80',
            totalResenas: 5,
            totalTrabajos: 3,
            miniaturasPortafolio: [],
          },
        ],
        meta: { total: 1 },
      }),
    );
    const { enrutador } = renderizarPanel('/resumen');

    fireEvent.click(await screen.findByRole('link', { name: 'Mi barbería' }));
    const pestanas = await screen.findByRole('navigation', { name: 'Pestañas de Mi barbería' });
    fireEvent.click(within(pestanas).getByRole('link', { name: 'Equipo' }));
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Equipo' });
    expect(rutaActual(enrutador)).toBe('/equipo');
    expect(screen.getByRole('link', { name: 'Invitar' })).toHaveAttribute(
      'href',
      '/equipo/invitar',
    );

    const tabla = await screen.findByRole('table');
    const carlos = within(tabla).getByRole('row', { name: /Carlos/ });
    expect(within(carlos).getByRole('link', { name: 'Carlos' })).toHaveAttribute(
      'href',
      `/equipo/${MEMBRESIA_CARLOS}`,
    );
    expect(within(carlos).getByRole('link', { name: 'Ver detalle de Carlos' })).toHaveAttribute(
      'href',
      `/equipo/${MEMBRESIA_CARLOS}`,
    );
    expect(within(carlos).getByText('Barbero')).toBeInTheDocument();
    expect(within(carlos).getByText('Activo')).toBeInTheDocument();
    expect(await within(carlos).findByText(/4\.8 \(5\)/)).toBeInTheDocument();
    expect(within(carlos).getByText('3 trabajos')).toBeInTheDocument();
    expect(within(carlos).getByText('2')).toBeInTheDocument();

    const diego = within(tabla).getByRole('row', { name: /Diego Ruiz/ });
    expect(within(diego).getByText('Invitado')).toBeInTheDocument();
    const mario = within(tabla).getByRole('row', { name: /Mario/ });
    expect(within(mario).getByText('Inactivo')).toBeInTheDocument();
    expect(within(tabla).getByText('Ernesto Cruz')).toBeInTheDocument();
  });

  it('PNL-01: sin personal muestra el vacio con Invitar barbero', async () => {
    configurarBase([]);
    const { enrutador } = renderizarPanel('/equipo');

    expect(await screen.findByText('Aún no hay barberos')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Invitar' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Invitar barbero' }));
    await screen.findByRole('heading', { name: 'Invitar barbero' });
    expect(rutaActual(enrutador)).toBe('/equipo/invitar');
  });

  it('pagina con botones de icono con nombre accesible', async () => {
    const api = configurarBase();
    api.responder(
      GET_PERSONAL,
      () => json({ datos: personalBase, meta: { pagina: 1, limite: 5, total: 7 } }),
      () => json({ datos: [personalBase[1]!], meta: { pagina: 2, limite: 5, total: 7 } }),
    );
    renderizarPanel('/equipo');

    expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
  });

  it('muestra error y permite reintentar cuando falla la carga de personal', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_PERSONAL, sinRed, () =>
      json({ datos: personalBase, meta: { pagina: 1, limite: 50, total: personalBase.length } }),
    );
    renderizarPanel('/equipo');

    expect(await screen.findByRole('alert')).toHaveTextContent(/No pudimos cargar el personal/);
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Carlos')).toBeInTheDocument();
  });

  it('HU-ADM-03, D-45: valida el correo, envia invitacion y vuelve a Personal con aviso neutro', async () => {
    const api = configurarBase();
    api.responder(POST_INVITAR, () => json({ datos: { correo: 'nuevo@correo.com' } }, 201));
    const { enrutador } = renderizarPanel('/equipo/invitar');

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

    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Equipo' });
    expect(rutaActual(enrutador)).toBe('/equipo');
    expect(api.solicitudes(POST_INVITAR)[0]?.cuerpo).toEqual({ correo: 'nuevo@correo.com' });
    expect(
      screen.getByText(/Registramos la invitación para nuevo@correo\.com/),
    ).toBeInTheDocument();
  });

  it('D-15: muestra DEMASIADAS_SOLICITUDES al superar el limite de invitaciones', async () => {
    const api = configurarBase();
    api.responder(POST_INVITAR, () => errorApi('DEMASIADAS_SOLICITUDES', 429));
    renderizarPanel('/equipo/invitar');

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
    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

    expect(await screen.findByText('Tiene 2 citas futuras agendadas.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver citas futuras' })).toHaveAttribute(
      'href',
      `/equipo/${MEMBRESIA_CARLOS}/citas`,
    );

    expect(
      screen.getByRole('switch', { name: 'Puede editar su horario desde la app' }),
    ).not.toBeChecked();
    fireEvent.change(screen.getByLabelText('Nombre visible'), {
      target: { value: 'Carlos M.' },
    });
    fireEvent.click(screen.getByRole('switch', { name: 'Puede editar su horario desde la app' }));
    fireEvent.click(screen.getByRole('button', { name: /Barba/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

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
    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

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
    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Desactivar' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('¿Desactivar a Carlos?');
    expect(dialogo).toHaveTextContent('Tiene 2 citas futuras');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Sí, desactivar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/citas futuras/);
    expect(screen.getByText('Citas futuras que impiden desactivar')).toBeInTheDocument();
    expect(await screen.findByText(/10:00/)).toBeInTheDocument();
    expect(screen.getByText(/11:30/)).toBeInTheDocument();
  });

  it('D-08: para propietario oculta campos de barbero y muestra ULTIMO_PROPIETARIO', async () => {
    const patchRuta = `PATCH /barberias/${ID}/personal/${MEMBRESIA_PROP}`;
    const api = configurarBase();
    api.responder(patchRuta, () => errorApi('ULTIMO_PROPIETARIO', 409));
    renderizarPanel(`/equipo/${MEMBRESIA_PROP}`);

    await screen.findByRole('heading', { name: 'Ana Pérez' });
    expect(screen.queryByLabelText('Nombre visible')).not.toBeInTheDocument();
    expect(screen.queryByText('Horario propio')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Sí, desactivar',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/al menos un propietario activo/);
  });

  it('D-06: cancela invitacion pendiente, reactiva inactivo con perfil y ofrece reinvitar sin perfil', async () => {
    const patchDiego = `PATCH /barberias/${ID}/personal/${MEMBRESIA_DIEGO}`;
    const apiDiego = configurarBase();
    apiDiego.responder(patchDiego, () =>
      json({ datos: { ...personalBase[2], estado: 'INACTIVO' } }),
    );
    const { unmount } = renderizarPanel(`/equipo/${MEMBRESIA_DIEGO}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar invitación' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Sí, cancelar invitación',
      }),
    );
    expect(await screen.findByText('Cancelamos la invitación.')).toBeInTheDocument();
    expect(apiDiego.solicitudes(patchDiego)[0]?.cuerpo).toEqual({ estado: 'INACTIVO' });
    unmount();

    const patchMario = `PATCH /barberias/${ID}/personal/${MEMBRESIA_MARIO}`;
    const apiMario = configurarBase();
    apiMario.responder(patchMario, () => json({ datos: { ...personalBase[3], estado: 'ACTIVO' } }));
    const vistaMario = renderizarPanel(`/equipo/${MEMBRESIA_MARIO}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar' }));
    expect(await screen.findByText('La membresía volvió a estar activa.')).toBeInTheDocument();
    expect(apiMario.solicitudes(patchMario)[0]?.cuerpo).toEqual({ estado: 'ACTIVO' });
    vistaMario.unmount();

    configurarBase();
    renderizarPanel(`/equipo/${MEMBRESIA_ERNESTO}`);
    expect(await screen.findByRole('link', { name: /Enviar nueva invitación/ })).toHaveAttribute(
      'href',
      '/equipo/invitar',
    );
  });
});

describe('Enlace para reservar del barbero en Personal (D-109, T10.114)', () => {
  const BASE = 'https://reservas.barlis.test';

  it('ADM-04: un barbero activo muestra su QR con ambos UUID y no consulta su perfil a la API', async () => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', BASE);
    const api = configurarBase();
    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

    const tarjeta = await screen.findByRole('region', { name: 'Enlace para reservar' });
    expect(within(tarjeta).getByTestId('enlace-publico-barbero')).toHaveTextContent(
      `${BASE}/b/${ID}/barbero/${BARBERO_CARLOS}`,
    );
    expect(await within(tarjeta).findByRole('img', { name: /Carlos/ })).toBeInTheDocument();
    expect(within(tarjeta).getByRole('button', { name: 'Copiar enlace' })).toBeEnabled();
    expect(within(tarjeta).getByRole('button', { name: 'Descargar QR (PNG)' })).toBeEnabled();
    expect(api.solicitudes(`GET /barberias/${ID}/barberos/${BARBERO_CARLOS}`)).toHaveLength(0);
  });

  it('un barbero inactivo, uno invitado y un propietario sin perfil no tienen la acción', async () => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', BASE);
    for (const membresiaId of [MEMBRESIA_MARIO, MEMBRESIA_DIEGO, MEMBRESIA_PROP]) {
      configurarBase();
      const vista = renderizarPanel(`/equipo/${membresiaId}`);
      await screen.findByRole('region', { name: 'Estado de la membresía' });
      expect(
        screen.queryByRole('region', { name: 'Enlace para reservar' }),
      ).not.toBeInTheDocument();
      vista.unmount();
    }
  });

  it('sin VITE_URL_BASE_PUBLICA avisa y deshabilita las acciones del enlace', async () => {
    vi.stubEnv('VITE_URL_BASE_PUBLICA', '');
    configurarBase();
    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

    const tarjeta = await screen.findByRole('region', { name: 'Enlace para reservar' });
    expect(within(tarjeta).getByRole('status')).toHaveTextContent('VITE_URL_BASE_PUBLICA');
    expect(within(tarjeta).queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('Horario propio del barbero en el panel (ADM-06, D-31, D-44, Hueco 9)', () => {
  it('D-31, D-44: avisa sin horario propio y enlaza a la pestaña del barbero en Horarios', async () => {
    configurarBase(personalBase, [horarioGeneralLunes]);
    const { enrutador } = renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

    expect(await screen.findByText(/Aún no tiene horario propio/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Editar horario' }));

    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Horarios' });
    expect(rutaActual(enrutador)).toBe('/horarios');
    expect(enrutador.state.location.search).toBe(`?barbero=${BARBERO_CARLOS}`);
  });

  it('las rutas viejas de un día del barbero llevan a su pestaña de Horarios', async () => {
    configurarBase(personalBase, [horarioGeneralLunes]);
    const { enrutador } = renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}/horarios/lunes`);

    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Horarios' });
    expect(rutaActual(enrutador)).toBe('/horarios');
    expect(enrutador.state.location.search).toBe(`?barbero=${BARBERO_CARLOS}`);
  });
});

describe('Dueño que también atiende en Equipo (D-150, T10.339)', () => {
  const BARBERO_DUENO = '6f1c2a40-0000-4000-8000-000000000801';
  const PATCH_PROPIO = `PATCH /barberias/${ID}/personal/${corteFino.id}`;
  const GET_SUSCRIPCION = `GET /barberias/${ID}/suscripcion`;

  const duenoSinPerfil: ElementoPersonal = {
    membresiaId: corteFino.id,
    rol: 'PROPIETARIO',
    estado: 'ACTIVO',
    usuario: { nombre: 'Ana Pérez', correo: 'ana@correo.com' },
    barbero: null,
    citasFuturas: 0,
  };

  const duenoQueAtiende: ElementoPersonal = {
    ...duenoSinPerfil,
    barbero: {
      id: BARBERO_DUENO,
      nombreVisible: 'Ana',
      urlFoto: null,
      puedeEditarHorario: true,
      servicios: [SERVICIO_CORTE],
    },
    citasFuturas: 1,
  };

  it.each([
    ['servicios', 'Equipo'],
    ['horario', 'Horario propio'],
  ])('enfoca %s al recargar el detalle del dueño que atiende', async (destino, nombre) => {
    configurarBase([duenoQueAtiende]);
    renderizarPanel(`/equipo/${corteFino.id}#${destino}`);
    expect(await screen.findByRole('region', { name: nombre })).toHaveFocus();
  });

  it('activa la atención del propietario desde Equipo con borde, avisa y lleva al detalle', async () => {
    const api = configurarBase([duenoSinPerfil]);
    api.responder(PATCH_PROPIO, () => json({ datos: duenoQueAtiende }));
    api.responder(
      GET_PERSONAL,
      () => json({ datos: [duenoSinPerfil], meta: { pagina: 1, limite: 50, total: 1 } }),
      () => json({ datos: [duenoQueAtiende], meta: { pagina: 1, limite: 50, total: 1 } }),
    );
    const { enrutador } = renderizarPanel('/equipo');

    // Sin barberos activos antes de activarse
    expect(await screen.findByText(/No tienes barberos activos/)).toBeInTheDocument();

    const botonActivar = screen.getByRole('button', { name: 'Yo también atiendo clientes' });
    expect(botonActivar.className).toContain('border-borde-secundario');
    fireEvent.click(botonActivar);

    expect(
      await screen.findByText('Ya eres parte del equipo. Falta elegir tus servicios y tu horario'),
    ).toBeInTheDocument();
    expect(api.solicitudes(PATCH_PROPIO)[0]?.cuerpo).toEqual({ atiende: true });
    await waitFor(() => expect(rutaActual(enrutador)).toBe(`/equipo/${corteFino.id}`));
  });

  it('D-151: "Sin servicios asignados" aparece una sola vez por fila en la tabla', async () => {
    const barberoSinServicios: ElementoPersonal = {
      ...duenoQueAtiende,
      barbero: { ...duenoQueAtiende.barbero!, servicios: [] },
    };
    const api = configurarBase([barberoSinServicios]);
    api.responder(`GET /barberias/${ID}/barberos`, () => json({ datos: [] }));
    renderizarPanel('/equipo');

    await screen.findByText('Propietario · Atiende');
    expect(screen.getAllByText('Sin servicios asignados')).toHaveLength(1);
  });

  it('D-151 (ajuste 4): avisa despublicación en Dejar de atender y Desactivar si otro barbero activo no tiene servicios', async () => {
    const otroSinServicios: ElementoPersonal = {
      membresiaId: MEMBRESIA_CARLOS,
      rol: 'BARBERO',
      estado: 'ACTIVO',
      usuario: { nombre: 'Carlos', correo: 'carlos@correo.com' },
      barbero: {
        id: BARBERO_CARLOS,
        nombreVisible: 'Carlos',
        urlFoto: null,
        puedeEditarHorario: false,
        servicios: [],
      },
      citasFuturas: 0,
    };
    const api = configurarBase([duenoQueAtiende, otroSinServicios]);
    api.responder(`GET /barberias/${ID}/gestion`, () =>
      json({
        datos: {
          id: ID,
          nombre: 'Corte Fino',
          descripcion: null,
          direccion: 'Av. 1',
          telefono: '+593991234567',
          zonaHoraria: 'America/Guayaquil',
          publicada: true,
          pausada: false,
          pausaRegresaEn: null,
          latitud: null,
          longitud: null,
          urlPortada: null,
          redesSociales: {},
        },
      }),
    );

    renderizarPanel(`/equipo/${corteFino.id}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Dejar de atender' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent(
      'Tu barbería dejará de aparecer para los clientes hasta que otro barbero atienda.',
    );
  });

  it('D-151 (ajuste 4): con más de una página de personal usa el aviso condicional', async () => {
    const api = configurarBase([duenoQueAtiende]);
    api.responder(GET_PERSONAL, () =>
      json({ datos: [duenoQueAtiende], meta: { pagina: 1, limite: 50, total: 60 } }),
    );
    api.responder(`GET /barberias/${ID}/gestion`, () =>
      json({
        datos: {
          id: ID,
          nombre: 'Corte Fino',
          descripcion: null,
          direccion: 'Av. 1',
          telefono: '+593991234567',
          zonaHoraria: 'America/Guayaquil',
          publicada: true,
          pausada: false,
          pausaRegresaEn: null,
          latitud: null,
          longitud: null,
          urlPortada: null,
          redesSociales: {},
        },
      }),
    );

    renderizarPanel(`/equipo/${corteFino.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Dejar de atender' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent(
      'Si no queda otro barbero con servicios, tu barbería dejará de aparecer para los clientes.',
    );
  });

  it('muestra detalle completo de barbero para el dueño que atiende, oculta puedeEditarHorario y deja dejar de atender con confirmación', async () => {
    const api = configurarBase([duenoQueAtiende]);
    api.responder(PATCH_PROPIO, () => json({ datos: duenoSinPerfil }));
    renderizarPanel(`/equipo/${corteFino.id}`);

    expect(await screen.findByText('Tiene 1 cita futura agendada.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver citas futuras' })).toHaveAttribute(
      'href',
      `/equipo/${corteFino.id}/citas`,
    );
    expect(screen.getByRole('tab', { name: 'Trabajos' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre visible')).toHaveValue('Ana');
    expect(
      screen.queryByRole('switch', { name: 'Puede editar su horario desde la app' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Horario propio')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Dejar de atender' }));
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('¿Dejar de atender clientes?');
    expect(dialogo).toHaveTextContent('Tu acceso como propietario al panel web no cambia');
    expect(dialogo).toHaveTextContent('Tiene 1 cita futura');

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Sí, dejar de atender' }));
    expect(
      await screen.findByText(
        'Dejaste de atender clientes. Tu acceso como propietario sigue activo.',
      ),
    ).toBeInTheDocument();
    expect(api.solicitudes(PATCH_PROPIO)[0]?.cuerpo).toEqual({ atiende: false });
  });

  it('LIMITE_BARBEROS por cupo lleno explica el límite y enlaza a Suscripción; con suscripción SUSPENDIDA explica que está suspendida', async () => {
    const apiLimite = configurarBase([duenoSinPerfil]);
    apiLimite.responder(GET_SUSCRIPCION, () =>
      json({
        datos: {
          plan: 'BASICO',
          estado: 'ACTIVA',
          limiteBarberos: 2,
          barberosActivos: 2,
          periodoVenceEn: null,
          graciaVenceEn: null,
          diasRestantes: null,
        },
      }),
    );
    apiLimite.responder(PATCH_PROPIO, () => errorApi('LIMITE_BARBEROS', 409));
    const vistaLimite = renderizarPanel('/equipo');

    fireEvent.click(await screen.findByRole('button', { name: 'Yo también atiendo clientes' }));
    const alertaLimite = await screen.findByRole('alert');
    expect(alertaLimite).toHaveTextContent(/límite de barberos activos/i);
    expect(within(alertaLimite).getByRole('link', { name: 'Ir a Mi plan' })).toHaveAttribute(
      'href',
      '/suscripcion',
    );
    vistaLimite.unmount();

    const apiSuspendida = configurarBase([duenoSinPerfil]);
    apiSuspendida.responder(GET_SUSCRIPCION, () =>
      json({
        datos: {
          plan: 'BASICO',
          estado: 'SUSPENDIDA',
          limiteBarberos: 2,
          barberosActivos: 0,
          periodoVenceEn: null,
          graciaVenceEn: null,
          diasRestantes: null,
        },
      }),
    );
    apiSuspendida.responder(PATCH_PROPIO, () => errorApi('LIMITE_BARBEROS', 409));
    renderizarPanel('/equipo');

    fireEvent.click(await screen.findByRole('button', { name: 'Yo también atiendo clientes' }));
    const alertaSuspendida = await screen.findByRole('alert');
    expect(alertaSuspendida).toHaveTextContent(/suscripción está suspendida/i);
    expect(alertaSuspendida).not.toHaveTextContent(/límite de barberos/i);
    expect(within(alertaSuspendida).getByRole('link', { name: 'Ir a Mi plan' })).toHaveAttribute(
      'href',
      '/suscripcion',
    );
  });
});
