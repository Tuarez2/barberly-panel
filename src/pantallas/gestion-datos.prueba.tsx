import { act, fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mapaFalso } from '@/pruebas/mapa-falso';
import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const GET_BARBERIA = `GET /barberias/${ID}`;
const PATCH_BARBERIA = `PATCH /barberias/${ID}`;
const PUT_PORTADA = `PUT /barberias/${ID}/portada`;
const DELETE_PORTADA = `DELETE /barberias/${ID}/portada`;
const URL_PORTADA = 'https://archivos.prueba/barberias/portada-1.jpg';

function detalleBarberia(cambios: Record<string, unknown> = {}) {
  return {
    id: ID,
    nombre: 'Corte Fino',
    descripcion: 'Cortes clásicos y degradados.',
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
    visibleParaClientes: true,
    fechaRegresoEn: null,
    activo: true,
    ...cambios,
  };
}

function barberiaEditada(cambios: Record<string, unknown> = {}) {
  const {
    id,
    nombre,
    descripcion,
    direccion,
    telefono,
    urlPortada,
    latitud,
    longitud,
    publicada,
    activo,
  } = detalleBarberia(cambios);
  return {
    id,
    nombre,
    descripcion,
    direccion,
    telefono,
    urlPortada,
    latitud,
    longitud,
    publicada,
    activo,
    membresia: { id: corteFino.id, rol: 'PROPIETARIO', estado: 'ACTIVO' },
  };
}

function escribir(etiqueta: string, valor: string) {
  fireEvent.change(screen.getByLabelText(etiqueta), { target: { value: valor } });
}

// El botón de la cabecera; con cambios aparece otro igual en la barra inferior.
const guardar = () => fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

function elegirArchivo(archivo: File) {
  fireEvent.change(screen.getByLabelText('Elegir imagen de portada'), {
    target: { files: [archivo] },
  });
}

const jpeg = (bytes = 1024) =>
  new File([new Uint8Array(bytes)], 'portada.jpg', { type: 'image/jpeg' });

async function abrir(detalle = detalleBarberia()) {
  const api = conSesionGuardada(propietario);
  api.responder(GET_BARBERIA, () => json({ datos: detalle }));
  const resultado = renderizarPanel('/barberia');
  await screen.findByLabelText('Dirección');
  return { api, ...resultado };
}

describe('Datos de la barberia (ADM-01)', () => {
  it('al abrir el destino de Ubicación enfoca el mapa y una publicada conserva el pin', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () =>
      json({
        datos: detalleBarberia({ publicada: true, latitud: -2.18, longitud: -79.89 }),
      }),
    );
    renderizarPanel('/barberia#ubicacion');
    const ubicacion = await screen.findByRole('region', { name: 'Ubicación' });
    expect(ubicacion).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Quitar ubicación' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Puedes mover el pin para ajustar la ubicación de tu barbería.'),
    ).toBeInTheDocument();
  });

  it('enfoca Portada al abrir su enlace directamente', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () => json({ datos: detalleBarberia() }));
    renderizarPanel('/barberia#portada');
    expect(await screen.findByRole('region', { name: 'Portada' })).toHaveFocus();
  });

  it('ADM-01: desde el menu abre Datos con los valores actuales', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(GET_BARBERIA, () => json({ datos: detalleBarberia() }));
    const { enrutador } = renderizarPanel('/resumen');

    fireEvent.click(await screen.findByRole('link', { name: 'Mi barbería' }));
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Datos' });
    expect(rutaActual(enrutador)).toBe('/barberia');
    expect(await screen.findByLabelText('Nombre')).toHaveValue('Corte Fino');
    expect(screen.getByLabelText('Descripción (opcional)')).toHaveValue(
      'Cortes clásicos y degradados.',
    );
    expect(screen.getByLabelText('Dirección')).toHaveValue('Av. V. E. Estrada 412, Guayaquil');
    expect(screen.getByLabelText('Teléfono')).toHaveValue('+593991234567');
    expect(screen.getByTestId('vista-telefono')).toHaveTextContent('099 123 4567');
    expect(screen.getByText('Aún no tienes portada')).toBeInTheDocument();

    expect(screen.getByText('Así te ven los clientes')).toBeInTheDocument();
  });

  it('ADM-01: guarda con PATCH, normaliza el telefono, borra la descripcion vacia y recarga el perfil', async () => {
    const { api } = await abrir();
    api.responder(PATCH_BARBERIA, () =>
      json({
        datos: barberiaEditada({
          nombre: 'Corte Fino Urdesa',
          descripcion: null,
          telefono: '+593991234568',
        }),
      }),
    );

    escribir('Nombre', '  Corte Fino Urdesa ');
    escribir('Descripción (opcional)', '   ');
    escribir('Teléfono', '099 123 4568');
    guardar();

    expect(
      await screen.findByText('Los datos de tu barbería se actualizaron.'),
    ).toBeInTheDocument();
    const [solicitud] = api.solicitudes(PATCH_BARBERIA);
    expect(solicitud?.cuerpo).toEqual({
      nombre: 'Corte Fino Urdesa',
      descripcion: '',
      direccion: 'Av. V. E. Estrada 412, Guayaquil',
      telefono: '+593991234568',
    });
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(screen.getByLabelText('Nombre')).toHaveValue('Corte Fino Urdesa');
    expect(screen.getByLabelText('Teléfono')).toHaveValue('+593991234568');
    expect(api.solicitudes('GET /usuarios/yo')).toHaveLength(2);
  });

  it('reemplaza las redes de la barbería y permite borrar un enlace (T10.55)', async () => {
    const redesSociales = { instagram: 'https://instagram.com/cortefino' };
    const { api } = await abrir(detalleBarberia({ redesSociales }));
    api.responder(PATCH_BARBERIA, () => {
      api.responder(GET_BARBERIA, () => json({ datos: detalleBarberia() }));
      return json({ datos: { ...barberiaEditada(), redesSociales: {} } });
    });

    expect(screen.getByLabelText('Instagram')).toHaveValue(redesSociales.instagram);
    escribir('Instagram', '');
    guardar();
    await screen.findByText('Los datos de tu barbería se actualizaron.');
    expect(api.solicitudes(PATCH_BARBERIA)[0]?.cuerpo).toMatchObject({ redesSociales: {} });
    expect(screen.getByLabelText('Instagram')).toHaveValue('');
    expect(screen.queryByRole('region', { name: 'Tienes cambios sin guardar' })).toBeNull();
  });

  it('ADM-01, D-58: sin pin muestra Sin ubicacion, la atribucion de OpenStreetMap y no envia coordenadas', async () => {
    const { api } = await abrir();
    api.responder(PATCH_BARBERIA, () => json({ datos: barberiaEditada() }));

    expect(screen.getByText('Sin ubicación')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'OpenStreetMap' })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/copyright',
    );
    expect(screen.getByTestId('mosaicos')).toHaveAttribute(
      'data-url',
      'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    );
    expect(screen.queryByRole('button', { name: 'Quitar ubicación' })).not.toBeInTheDocument();

    escribir('Nombre', 'Corte Fino 2');
    guardar();
    await screen.findByText('Los datos de tu barbería se actualizaron.');
    expect(api.solicitudes(PATCH_BARBERIA)[0]?.cuerpo).not.toHaveProperty('latitud');
  });

  it('ADM-01, D-58: el clic pone el pin, el arrastre lo mueve y se guarda con las coordenadas', async () => {
    const { api } = await abrir();
    api.responder(PATCH_BARBERIA, () =>
      json({ datos: barberiaEditada({ latitud: -2.18, longitud: -79.91 }) }),
    );

    act(() => mapaFalso.clic(-2.17, -79.92));
    expect(screen.getByText('Latitud -2.170000, longitud -79.920000')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('pin'));
    expect(screen.getByText('Latitud -2.180000, longitud -79.910000')).toBeInTheDocument();

    guardar();
    await screen.findByText('Los datos de tu barbería se actualizaron.');
    const cuerpo = api.solicitudes(PATCH_BARBERIA)[0]?.cuerpo as Record<string, unknown>;
    expect(cuerpo.latitud).toBeCloseTo(-2.18);
    expect(cuerpo.longitud).toBeCloseTo(-79.91);
    expect(screen.getByText('Latitud -2.180000, longitud -79.910000')).toBeInTheDocument();
  });

  it('ADM-01, D-58: Quitar ubicacion envia latitud y longitud null', async () => {
    const { api } = await abrir(detalleBarberia({ latitud: -2.17, longitud: -79.92 }));
    api.responder(PATCH_BARBERIA, () => json({ datos: barberiaEditada() }));

    expect(screen.getByText('Latitud -2.170000, longitud -79.920000')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar ubicación' }));
    expect(screen.getByText('Sin ubicación')).toBeInTheDocument();

    guardar();
    await screen.findByText('Los datos de tu barbería se actualizaron.');
    expect(api.solicitudes(PATCH_BARBERIA)[0]?.cuerpo).toMatchObject({
      latitud: null,
      longitud: null,
    });
    expect(screen.getByText('Sin ubicación')).toBeInTheDocument();
  });

  it('PNL-01, T8.62: sin cambios no hay Guardar arriba y la barra fija aparece al editar', async () => {
    await abrir();

    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Tienes cambios sin guardar' }),
    ).not.toBeInTheDocument();

    escribir('Nombre', 'Corte Fino Urdesa');
    const barra = screen.getByRole('region', { name: 'Tienes cambios sin guardar' });
    expect(within(barra).getByRole('button', { name: 'Guardar' })).toBeEnabled();
    expect(screen.getByTestId('vista-nombre')).toHaveTextContent('Corte Fino Urdesa');

    fireEvent.click(within(barra).getByRole('button', { name: 'Descartar' }));
    expect(screen.getByLabelText('Nombre')).toHaveValue('Corte Fino');
    expect(
      screen.queryByRole('region', { name: 'Tienes cambios sin guardar' }),
    ).not.toBeInTheDocument();
  });

  it('ADM-01: valida con las reglas de POST /barberias antes de enviar', async () => {
    const { api } = await abrir();

    escribir('Nombre', 'AB');
    escribir('Dirección', '');
    escribir('Teléfono', '12');
    guardar();

    expect(
      await screen.findByText('El nombre debe tener al menos 3 caracteres'),
    ).toBeInTheDocument();
    expect(screen.getByText('La dirección debe tener al menos 3 caracteres')).toBeInTheDocument();
    expect(screen.getByText('El teléfono debe tener de 7 a 15 dígitos')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_BARBERIA)).toHaveLength(0);
  });

  it('DATOS_INVALIDOS de la API se muestra junto al campo', async () => {
    const { api } = await abrir();
    api.responder(PATCH_BARBERIA, () =>
      errorApi('DATOS_INVALIDOS', 422, [
        { campo: 'direccion', mensaje: 'La dirección no puede tener caracteres de control' },
      ]),
    );

    escribir('Teléfono', '099 123 4567');
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(
      screen.getByText('La dirección no puede tener caracteres de control'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Dirección')).toHaveAttribute('aria-invalid', 'true');
  });

  it('ADM-01: sube la portada en multipart con el campo imagen y la muestra', async () => {
    const { api } = await abrir();
    api.responder(PUT_PORTADA, () => json({ datos: { urlPortada: URL_PORTADA } }));
    const archivo = jpeg();

    fireEvent.click(screen.getByRole('button', { name: 'Subir portada' }));
    elegirArchivo(archivo);

    expect(await screen.findByText('Tu portada se actualizó.')).toBeInTheDocument();
    const imagenesPortada = screen.getAllByRole('img', { name: 'Portada de Corte Fino' });
    expect(imagenesPortada).toHaveLength(1);
    expect(imagenesPortada[0]).toHaveAttribute('src', URL_PORTADA);
    const [solicitud] = api.solicitudes(PUT_PORTADA);
    expect(solicitud?.cuerpo).toBeInstanceOf(FormData);
    expect((solicitud?.cuerpo as FormData).get('imagen')).toBe(archivo);
    expect(solicitud?.contentType).toBeUndefined();
    expect(solicitud?.autorizacion).toBe('Bearer acceso-nuevo');
    expect(screen.getByRole('button', { name: 'Cambiar portada' })).toBeInTheDocument();
  });

  it('ADM-01: un GIF o una imagen de mas de 5 MB no se envian', async () => {
    const { api } = await abrir();

    elegirArchivo(new File(['gif'], 'portada.gif', { type: 'image/gif' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Elige una imagen JPEG o PNG de hasta 5 MB.',
    );

    elegirArchivo(jpeg(5 * 1024 * 1024 + 1));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Elige una imagen JPEG o PNG de hasta 5 MB.',
    );
    expect(api.solicitudes(PUT_PORTADA)).toHaveLength(0);
  });

  it('ADM-01: si la API rechaza el contenido de la imagen, lo explica', async () => {
    const { api } = await abrir();
    api.responder(PUT_PORTADA, () => errorApi('DATOS_INVALIDOS', 422));

    elegirArchivo(new File(['no es imagen'], 'falsa.png', { type: 'image/png' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Elige una imagen JPEG o PNG de hasta 5 MB.',
    );
    expect(screen.getByText('Aún no tienes portada')).toBeInTheDocument();
  });

  it('ADM-01: quita la portada con DELETE', async () => {
    const { api } = await abrir(detalleBarberia({ urlPortada: URL_PORTADA }));
    api.responder(DELETE_PORTADA, () => new Response(null, { status: 204 }));

    expect(screen.getByRole('img', { name: 'Portada de Corte Fino' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar portada' }));
    // Destructiva: pide confirmar y dice el impacto (Principio de UI 4).
    const dialogo = await screen.findByRole('alertdialog');
    expect(dialogo).toHaveTextContent('Tus clientes verán tu barbería sin imagen.');
    expect(api.solicitudes(DELETE_PORTADA)).toHaveLength(0);
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Quitar portada' }));

    expect(await screen.findByText('Quitamos tu portada.')).toBeInTheDocument();
    expect(screen.getByText('Aún no tienes portada')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitar portada' })).not.toBeInTheDocument();
    expect(api.solicitudes(DELETE_PORTADA)).toHaveLength(1);
  });
});
