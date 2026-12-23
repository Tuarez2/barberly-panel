// Pestaña Trabajos en detalle de personal (E4D.F, T10.26, D-74): cuadrícula del portafolio,
// filtro por estilo, fecha de subida, respaldo de consentimiento y eliminación con confirmación.
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ElementoPersonal, FotoPortafolio, ServicioGestion } from '@/api/contrato';
import {
  conSesionGuardada,
  errorApi,
  json,
  membresia,
  perfilCon,
  sinRed,
} from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const MEMBRESIA_PROP = '6f1c2a40-0000-4000-8000-000000000901';
const MEMBRESIA_CARLOS = '6f1c2a40-0000-4000-8000-000000000902';
const BARBERO_CARLOS = '6f1c2a40-0000-4000-8000-000000000912';
const SERVICIO_CORTE = '6f1c2a40-0000-4000-8000-000000000921';
const FOTO_1 = '6f1c2a40-0000-4000-8000-000000000931';
const FOTO_2 = '6f1c2a40-0000-4000-8000-000000000932';
const FOTO_3 = '6f1c2a40-0000-4000-8000-000000000933';

const GET_BARBERIA = `GET /barberias/${ID}`;
const GET_PERSONAL = `GET /barberias/${ID}/personal`;
const GET_SERVICIOS = `GET /barberias/${ID}/servicios`;
const GET_HORARIOS = `GET /barberias/${ID}/horarios`;
const GET_PORTAFOLIO = `GET /barberias/${ID}/barberos/${BARBERO_CARLOS}/portafolio`;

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
    citasFuturas: 0,
  },
];

const fotoFade: FotoPortafolio = {
  id: FOTO_1,
  perfilBarberoId: BARBERO_CARLOS,
  barberiaId: ID,
  url: `/api/v1/almacen/barberos/${BARBERO_CARLOS}/portafolio-1.jpg`,
  estilo: 'fade',
  descripcion: 'Fade medio con navaja',
  creadaEn: '2026-12-05T15:30:00.000Z',
  consentimiento: {
    confirmadoPorNombre: 'Carlos López',
    confirmadoEn: '2026-12-05T15:30:00.000Z',
  },
};

const fotoCrop: FotoPortafolio = {
  id: FOTO_2,
  perfilBarberoId: BARBERO_CARLOS,
  barberiaId: ID,
  url: `/api/v1/almacen/barberos/${BARBERO_CARLOS}/portafolio-2.jpg`,
  estilo: 'french-crop',
  descripcion: null,
  creadaEn: '2026-12-04T18:00:00.000Z',
  consentimiento: {
    confirmadoPorNombre: 'Carlos López',
    confirmadoEn: '2026-12-04T18:00:00.000Z',
  },
};

const fotoClasico: FotoPortafolio = {
  id: FOTO_3,
  perfilBarberoId: BARBERO_CARLOS,
  barberiaId: ID,
  url: `/api/v1/almacen/barberos/${BARBERO_CARLOS}/portafolio-3.jpg`,
  estilo: 'side-part',
  descripcion: 'Corte clásico a tijera',
  creadaEn: '2026-12-03T16:00:00.000Z',
  consentimiento: {
    confirmadoPorNombre: 'Carlos López',
    confirmadoEn: '2026-12-03T16:00:00.000Z',
  },
};

function configurarBase() {
  const api = conSesionGuardada(propietario);
  api.responder(GET_BARBERIA, () =>
    json({
      datos: { id: ID, nombre: 'Corte Fino', publicada: true, zonaHoraria: 'America/Guayaquil' },
    }),
  );
  api.responder(GET_PERSONAL, () =>
    json({ datos: personalBase, meta: { pagina: 1, limite: 50, total: personalBase.length } }),
  );
  api.responder(GET_SERVICIOS, () =>
    json({ datos: serviciosCatalogo, meta: { total: serviciosCatalogo.length } }),
  );
  api.responder(GET_HORARIOS, () => json({ datos: [] }));
  return api;
}

describe('Pestaña Trabajos del barbero en el panel (E4D.F, T10.26, D-74)', () => {
  it('muestra la cuadrícula con fecha de subida y respaldo de consentimiento al abrir Trabajos', async () => {
    const api = configurarBase();
    api.responder(GET_PORTAFOLIO, () =>
      json({
        datos: [fotoFade, fotoCrop],
        meta: { total: 2, siguienteCursor: null },
      }),
    );

    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);

    const pestanaTrabajos = await screen.findByRole('tab', { name: 'Trabajos' });
    expect(api.solicitudes(GET_PORTAFOLIO)).toHaveLength(0);

    fireEvent.mouseDown(pestanaTrabajos);

    expect(await screen.findByText('2 de 30 fotos')).toBeInTheDocument();
    expect(screen.getByText('Fade medio con navaja')).toBeInTheDocument();
    expect(screen.getByText('Subida el 5 de diciembre de 2026')).toBeInTheDocument();
    expect(
      screen.getByText('Consentimiento confirmado por Carlos López el 5 de diciembre de 2026'),
    ).toBeInTheDocument();
    expect(screen.getByText('Subida el 4 de diciembre de 2026')).toBeInTheDocument();
    expect(
      screen.getByText('Consentimiento confirmado por Carlos López el 4 de diciembre de 2026'),
    ).toBeInTheDocument();

    const imagenFade = screen.getByAltText('Trabajo de Fade medio realizado por Carlos');
    expect(imagenFade).toHaveAttribute(
      'src',
      `http://api.prueba/api/v1/almacen/barberos/${BARBERO_CARLOS}/portafolio-1.jpg`,
    );
  });

  it('filtra por estilo enviando ?estilo= y muestra estado vacío cuando no hay resultados', async () => {
    const api = configurarBase();
    api.responder(
      GET_PORTAFOLIO,
      () =>
        json({
          datos: [fotoFade, fotoCrop],
          meta: {
            total: 2,
            estilosConFotos: ['fade', 'french-crop', 'mullet'],
            siguienteCursor: null,
          },
        }),
      () => json({ datos: [fotoFade], meta: { total: 1, siguienteCursor: null } }),
      () => json({ datos: [], meta: { total: 0, siguienteCursor: null } }),
    );

    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Trabajos' }));
    await screen.findByText('2 de 30 fotos');

    const grupoFiltro = screen.getByRole('group', { name: 'Filtrar por estilo' });
    // D-131: solo los estilos con fotos, en el orden de la lista.
    expect(
      within(grupoFiltro)
        .getAllByRole('button')
        .map((boton) => boton.textContent),
    ).toEqual(['Todos', 'Fade medio', 'French crop', 'Mullet']);
    fireEvent.click(within(grupoFiltro).getByRole('button', { name: 'Fade medio' }));

    expect(await screen.findByText('1 foto')).toBeInTheDocument();
    const urls = api.fetch.mock.calls.map(([url]) => String(url));
    expect(urls.some((url) => url.includes('/portafolio?estilo=fade'))).toBe(true);

    fireEvent.click(within(grupoFiltro).getByRole('button', { name: 'Mullet' }));
    expect(await screen.findByText('No hay trabajos de este estilo.')).toBeInTheDocument();
  });

  it('permite moderar y eliminar una foto tras confirmar en el diálogo', async () => {
    const deleteRuta = `DELETE /barberias/${ID}/portafolio/${FOTO_1}`;
    const api = configurarBase();
    api.responder(
      GET_PORTAFOLIO,
      () => json({ datos: [fotoFade, fotoCrop], meta: { total: 2, siguienteCursor: null } }),
      () => json({ datos: [fotoCrop], meta: { total: 1, siguienteCursor: null } }),
    );
    api.responder(deleteRuta, () => new Response(null, { status: 204 }));

    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Trabajos' }));
    await screen.findByText('Fade medio con navaja');

    // Al abrir y cancelar no se envía DELETE.
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar foto de Fade medio' }));
    const dialogoCancel = await screen.findByRole('alertdialog');
    expect(dialogoCancel).toHaveTextContent('¿Eliminar esta foto del portafolio?');
    fireEvent.click(within(dialogoCancel).getByRole('button', { name: 'Cancelar' }));
    expect(api.solicitudes(deleteRuta)).toHaveLength(0);

    // Al confirmar se envía DELETE y se actualiza la lista.
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar foto de Fade medio' }));
    const dialogoConfirmar = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogoConfirmar).getByRole('button', { name: 'Sí, eliminar' }));

    expect(await screen.findByText('Eliminamos la foto del portafolio.')).toBeInTheDocument();
    expect(api.solicitudes(deleteRuta)).toHaveLength(1);
    expect(await screen.findByText('1 de 30 fotos')).toBeInTheDocument();
    expect(screen.queryByText('Fade medio con navaja')).not.toBeInTheDocument();
  });

  it('carga más páginas por cursor y permite reintentar ante error sin exponer detalles crudos', async () => {
    const api = configurarBase();
    api.responder(
      GET_PORTAFOLIO,
      sinRed,
      () => json({ datos: [fotoFade], meta: { total: 2, siguienteCursor: 'cursor-2' } }),
      () => json({ datos: [fotoClasico], meta: { total: 2, siguienteCursor: null } }),
    );
    api.responder(`DELETE /barberias/${ID}/portafolio/${FOTO_3}`, () =>
      errorApi('INTERNO', 500, { detalle: 'stack interno' }),
    );

    renderizarPanel(`/equipo/${MEMBRESIA_CARLOS}`);
    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Trabajos' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /No pudimos cargar los trabajos del barbero/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Fade medio con navaja')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cargar más' }));

    expect(await screen.findByText('Corte clásico a tijera')).toBeInTheDocument();
    const urls = api.fetch.mock.calls.map(([url]) => String(url));
    expect(urls.some((url) => url.includes('cursor=cursor-2'))).toBe(true);

    // Si falla el borrado muestra aviso genérico de error sin texto crudo.
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar foto de Side part' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Sí, eliminar',
      }),
    );
    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent(/Algo salió mal/);
    expect(alerta).not.toHaveTextContent(/stack interno/);
  });

  it('no muestra pestaña Trabajos cuando la persona no tiene perfil de barbero', async () => {
    configurarBase();
    renderizarPanel(`/equipo/${MEMBRESIA_PROP}`);

    await screen.findByRole('heading', { name: 'Ana Pérez' });
    expect(screen.queryByRole('tab', { name: 'Trabajos' })).not.toBeInTheDocument();
  });
});
