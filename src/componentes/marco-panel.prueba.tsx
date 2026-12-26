// Marco 2.0 del panel (PNL-01, D-10, D-155, AUT-09, T10.356–T10.359):
// redirecciones, 404, 6 secciones planas, pestañas persistentes con portal, plegado con memoria y
// foco, barra de cambios alineada, cuenta con apariencia y cierre seguro, y tema-inicial.js.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CLAVE_MENU_PLEGADO } from '@/navegacion/estado-menu';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';
import { CLAVE_BARBERIA_ACTIVA } from '@/sesion/almacen-barberia-activa';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;

// Simula el ancho de la ventana para matchMedia (min-width).
function simularAncho(ancho: number) {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: ancho >= Number(/(\d+)px/.exec(consulta)?.[1] ?? 0),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('data-tema');
  document.documentElement.removeAttribute('data-menu-plegado');
  document.title = 'Barlis · Panel';
  localStorage.clear();
});

describe('Redirecciones y 404 (PNL-01)', () => {
  it('/ lleva a /resumen y /gestion a /configurar', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/gestion');
    await screen.findByRole('heading', { name: 'Configura tu barbería' });
    expect(rutaActual(enrutador)).toBe('/configurar');
  });

  it('/gestion/servicios lleva a /servicios', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/gestion/servicios');
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Servicios' });
    expect(rutaActual(enrutador)).toBe('/servicios');
  });

  it('/gestion/personal/X lleva a /equipo/X con sus parametros', async () => {
    conSesionGuardada(propietario);
    const id = '6f1c2a40-0000-4000-8000-000000000777';
    const { enrutador } = renderizarPanel(`/gestion/personal/${id}`);
    await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(rutaActual(enrutador)).toBe(`/equipo/${id}`);
  });

  it('/gestion/personal/X/horarios/lunes y /perfil/editar conservan parametros', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/gestion/personal/abc/horarios/lunes');
    await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(rutaActual(enrutador)).toBe('/equipo/abc/horarios/lunes');
    await enrutador.navigate('/perfil/editar');
    await screen.findByRole('heading', { name: 'Editar perfil' });
    expect(rutaActual(enrutador)).toBe('/perfil');
  });

  it('una ruta desconocida muestra la 404 con Ir al Resumen y campana en escritorio', async () => {
    simularAncho(1280);
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/no-existe');
    expect(await screen.findByText('No encontramos esta página.')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Notificaciones/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Ir al Resumen' }));
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
  });
});

describe('Menú claro de 6 secciones y contadores (D-155, T10.357)', () => {
  it('muestra 6 opciones planas sin grupos plegables y borra las claves viejas', async () => {
    simularAncho(1280);
    localStorage.setItem('barberly.menu.negocio', 'plegado');
    localStorage.setItem('barberly.menu.configuracion', 'plegado');
    conSesionGuardada(propietario);
    renderizarPanel('/servicios');

    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    const enlaces = within(menu).getAllByRole('link');
    expect(enlaces.map((e) => e.textContent)).toEqual([
      'Resumen',
      'Agenda',
      'Devoluciones',
      'Clientes',
      'Estadísticas',
      'Mi barbería',
    ]);
    expect(within(menu).queryByText('Negocio')).not.toBeInTheDocument();
    expect(within(menu).queryByText('Configuración')).not.toBeInTheDocument();
    expect(localStorage.getItem('barberly.menu.negocio')).toBeNull();
    expect(localStorage.getItem('barberly.menu.configuracion')).toBeNull();

    expect(within(menu).getByRole('link', { name: 'Mi barbería' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(menu).getByRole('link', { name: 'Resumen' })).not.toHaveAttribute('aria-current');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute(
      'href',
      '#contenido',
    );
  });

  it('marca activa la sección correcta en páginas hijas y ninguna en /notificaciones', async () => {
    simularAncho(1280);
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/servicios/nuevo');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(within(menu).getByRole('link', { name: 'Mi barbería' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.queryByRole('navigation', { name: /Pestañas de/ })).not.toBeInTheDocument();

    await enrutador.navigate('/clientes/u:123');
    await waitFor(() =>
      expect(within(menu).getByRole('link', { name: 'Clientes' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );

    await enrutador.navigate('/configurar');
    await waitFor(() =>
      expect(within(menu).getByRole('link', { name: 'Resumen' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );

    await enrutador.navigate('/notificaciones');
    await waitFor(() => {
      for (const enlace of within(menu).getAllByRole('link')) {
        expect(enlace).not.toHaveAttribute('aria-current');
      }
    });
  });

  it('muestra pasos pendientes solo en Resumen y desaparecen al completarlos', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({
        datos: {
          publicada: false,
          activo: true,
          progreso: { completos: 2, total: 5 },
          pasos: [],
        },
      }),
    );
    const { unmount } = renderizarPanel('/resumen');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(
      await within(menu).findByRole('link', { name: 'Resumen, 3 pasos pendientes' }),
    ).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Mi barbería' })).toBeInTheDocument();
    unmount();

    const apiCompleta = conSesionGuardada(propietario);
    apiCompleta.responder(`GET /barberias/${ID}/configuracion`, () =>
      json({
        datos: {
          publicada: true,
          activo: true,
          progreso: { completos: 5, total: 5 },
          pasos: [],
        },
      }),
    );
    renderizarPanel('/resumen');
    const menuCompleto = await screen.findByRole('navigation', { name: 'Menú del panel' });
    await waitFor(() =>
      expect(within(menuCompleto).getByRole('link', { name: 'Resumen' })).toBeInTheDocument(),
    );
    expect(within(menuCompleto).queryByRole('link', { name: /pasos pendientes/ })).toBeNull();
  });

  it('con una sola barbería muestra el nombre sin flecha ni desplegable; con dos o más abre el conmutador', async () => {
    simularAncho(1280);
    conSesionGuardada(
      perfilCon([membresia('PROPIETARIO', 'Barbería Artesanal del Centro Histórico', 1)]),
    );
    const { unmount } = renderizarPanel('/resumen');
    const nombre = await screen.findByTestId('barberia-activa');
    expect(nombre).toHaveTextContent('Barbería Artesanal del Centro Histórico');
    expect(
      screen.queryByRole('button', { name: /Barbería Artesanal del Centro Histórico/ }),
    ).not.toBeInTheDocument();
    unmount();

    const barba = membresia('PROPIETARIO', 'Barba Negra', 2);
    conSesionGuardada(perfilCon([corteFino, barba]));
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, barba.id);
    renderizarPanel('/resumen');
    fireEvent.click(await screen.findByRole('button', { name: /Barba Negra/ }));
    const lista = within(await screen.findByRole('list', { name: 'Barbería activa' }));
    fireEvent.click(lista.getByRole('button', { name: 'Corte Fino' }));
    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Corte Fino');
  });
});

describe('Plegado del menú, foco, almacenamiento y barra de cambios (D-155, T10.357)', () => {
  it('>= 1024 px: pliega, despliega, conserva el foco en el mismo botón y se recuerda al recargar', async () => {
    simularAncho(1280);
    conSesionGuardada(propietario);
    const { container, unmount } = renderizarPanel('/resumen');

    const botonCerrar = await screen.findByRole('button', { name: 'Cerrar menú' });
    expect(botonCerrar).toHaveAttribute('aria-expanded', 'true');
    const idControles = botonCerrar.getAttribute('aria-controls');
    expect(idControles).toBeTruthy();
    expect(document.getElementById(idControles!)).toBe(
      screen.getByRole('navigation', { name: 'Menú del panel' }),
    );
    expect(document.documentElement).not.toHaveAttribute('data-menu-plegado');
    expect(container.querySelector('aside')).toHaveClass('w-60');

    botonCerrar.focus();
    fireEvent.click(botonCerrar);

    // Mismo elemento DOM conserva el foco y pasa a "Abrir menú".
    expect(botonCerrar).toHaveFocus();
    expect(botonCerrar).toHaveAttribute('aria-label', 'Abrir menú');
    expect(botonCerrar).toHaveAttribute('aria-expanded', 'false');
    expect(document.documentElement).toHaveAttribute('data-menu-plegado', '1');
    expect(localStorage.getItem(CLAVE_MENU_PLEGADO)).toBe('plegado');
    expect(container.querySelector('aside')).toHaveClass('w-16');
    unmount();

    // Al recargar, arranca plegado de inmediato.
    const recargado = renderizarPanel('/resumen');
    const botonAbrir = await screen.findByRole('button', { name: 'Abrir menú' });
    expect(botonAbrir).toHaveAttribute('aria-expanded', 'false');
    expect(recargado.container.querySelector('aside')).toHaveClass('w-16');
    expect(document.documentElement).toHaveAttribute('data-menu-plegado', '1');

    botonAbrir.focus();
    fireEvent.click(botonAbrir);
    expect(botonAbrir).toHaveFocus();
    expect(botonAbrir).toHaveAttribute('aria-label', 'Cerrar menú');
    expect(document.documentElement).not.toHaveAttribute('data-menu-plegado');
    expect(localStorage.getItem(CLAVE_MENU_PLEGADO)).toBe('abierto');
  });

  it('funciona con almacenamiento bloqueado y con valor desconocido abre desplegado', async () => {
    simularAncho(1280);
    localStorage.setItem(CLAVE_MENU_PLEGADO, 'valor-desconocido');
    conSesionGuardada(propietario);
    const { unmount } = renderizarPanel('/resumen');
    expect(await screen.findByRole('button', { name: 'Cerrar menú' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    unmount();

    conSesionGuardada(propietario);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Bloqueado');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Bloqueado');
    });
    renderizarPanel('/resumen');
    const boton = await screen.findByRole('button', { name: 'Cerrar menú' });
    fireEvent.click(boton);
    expect(boton).toHaveAttribute('aria-expanded', 'false');
  });

  it('768 a 1023 px: solo íconos sin botón de plegar; < 768 px: hoja lateral', async () => {
    simularAncho(800);
    conSesionGuardada(propietario);
    const { unmount } = renderizarPanel('/resumen');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(within(menu).getByRole('link', { name: 'Mi barbería' })).toBeInTheDocument();
    expect(within(menu).queryByText('Mi barbería')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar menú' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir menú' })).not.toBeInTheDocument();
    unmount();

    simularAncho(400);
    renderizarPanel('/resumen');
    const botonMovil = await screen.findByRole('button', { name: 'Abrir menú' });
    expect(botonMovil).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Menú del panel' })).not.toBeInTheDocument();
  });

  it('la barra de cambios sin guardar queda junto al menú en ambos estados y de 768 a 1023 px no cambia', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({
        datos: {
          id: ID,
          nombre: 'Corte Fino',
          descripcion: null,
          direccion: 'Av. Principal 10',
          telefono: '+593991234567',
          latitud: null,
          longitud: null,
          urlPortada: null,
          publicada: true,
          visibleParaClientes: true,
          fechaRegresoEn: null,
          zonaHoraria: 'America/Guayaquil',
          redesSociales: {},
        },
      }),
    );
    const { unmount } = renderizarPanel('/barberia');
    const campoNombre = await screen.findByLabelText('Nombre');
    fireEvent.change(campoNombre, { target: { value: 'Corte Fino 2' } });

    const barra = await screen.findByRole('region', { name: 'Tienes cambios sin guardar' });
    expect(barra).toHaveClass('lg:left-60');
    expect(barra).not.toHaveClass('lg:left-16');

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(barra).toHaveClass('lg:left-16');
    expect(barra).not.toHaveClass('lg:left-60');
    expect(document.documentElement).toHaveAttribute('data-menu-plegado', '1');
    unmount();

    // De 768 a 1023 px mantiene md:left-16 aunque esté guardado como plegado.
    simularAncho(800);
    renderizarPanel('/barberia');
    fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: 'Corte Fino 3' } });
    const barraTablet = await screen.findByRole('region', { name: 'Tienes cambios sin guardar' });
    expect(barraTablet).toHaveClass('md:left-16');
    expect(document.documentElement).not.toHaveAttribute('data-menu-plegado');
  });

  it('tema-inicial.js ignora valores desconocidos de plegado y un fallo allí no impide aplicar el tema', () => {
    const script = readFileSync(resolve(process.cwd(), 'public/tema-inicial.js'), 'utf8');

    localStorage.setItem('barberly.tema', 'oscuro');
    localStorage.setItem(CLAVE_MENU_PLEGADO, 'cualquier-cosa');
    new Function(script)();
    expect(document.documentElement).toHaveAttribute('data-tema', 'oscuro');
    expect(document.documentElement).not.toHaveAttribute('data-menu-plegado');

    document.documentElement.removeAttribute('data-tema');
    localStorage.setItem(CLAVE_MENU_PLEGADO, 'plegado');
    new Function(script)();
    expect(document.documentElement).toHaveAttribute('data-menu-plegado', '1');

    document.documentElement.removeAttribute('data-tema');
    document.documentElement.removeAttribute('data-menu-plegado');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation((clave: string) => {
      if (clave === 'barberly.tema') return 'claro';
      throw new Error('Fallo en menú');
    });
    new Function(script)();
    expect(document.documentElement).toHaveAttribute('data-tema', 'claro');
    expect(document.documentElement).not.toHaveAttribute('data-menu-plegado');
  });
});

describe('Pestañas, portal de acciones, título del navegador y bloqueo sin guardar (D-155, T10.356)', () => {
  it('usa nav con aria-current (sin tablist), un único h1 y document.title limpio que se restaura al salir', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/servicios`, () => json({ datos: [] }));
    const { enrutador, unmount } = renderizarPanel('/resumen');

    await screen.findByRole('heading', { level: 1, name: 'Hola, Ana Pérez' });
    // Resumen usa el nombre de la sección, no el saludo del h1.
    expect(document.title).toBe('Resumen · Barlis');

    await enrutador.navigate('/servicios');
    const navPestanas = await screen.findByRole('navigation', { name: 'Pestañas de Mi barbería' });
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(within(navPestanas).getByRole('link', { name: 'Servicios' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const encabezados = screen.getAllByRole('heading', { level: 1 });
    expect(encabezados).toHaveLength(1);
    expect(encabezados[0]).toHaveAccessibleName('Mi barbería: Servicios');
    expect(document.title).toBe('Servicios · Barlis');

    await enrutador.navigate('/servicios/nuevo');
    await screen.findByRole('heading', { level: 1, name: 'Agregar servicio' });
    expect(document.title).toBe('Agregar servicio · Barlis');

    unmount();
    expect(document.title).toBe('Barlis · Panel');
  });

  it('al entrar directo a /servicios y /clientes-inactivos las acciones aparecen una sola vez en el encabezado', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/servicios`, () =>
      json({
        datos: [
          {
            id: '6f1c2a40-0000-4000-8000-000000000601',
            nombre: 'Corte clásico',
            descripcion: null,
            precio: '10.00',
            duracionMin: 30,
            activo: true,
            sinAnticipo: false,
            etiquetasEstilo: [],
          },
        ],
      }),
    );
    const { unmount } = renderizarPanel('/servicios');
    const botonesAgregar = await screen.findAllByRole('link', { name: 'Agregar servicio' });
    expect(botonesAgregar).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).closest('header')).toContainElement(
      botonesAgregar[0]!,
    );
    unmount();

    const apiClientes = conSesionGuardada(propietario);
    apiClientes.responder(`GET /barberias/${ID}/clientes/inactivos`, () =>
      json({ datos: [], meta: { pagina: 1, limite: 20, total: 0 } }),
    );
    renderizarPanel('/clientes-inactivos');
    const botonesOrden = await screen.findAllByTestId('orden-recientes');
    expect(botonesOrden).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).closest('header')).toContainElement(
      botonesOrden[0]!,
    );
  });

  it('en Reglas el contenido se alinea a la izquierda con el encabezado de Mi barbería (sin mx-auto)', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () => new Promise<Response>(() => {}));
    renderizarPanel('/reglas');

    const carga = await screen.findByRole('status', { name: /Cargando/ });
    const contenedorPagina = carga.parentElement!;
    expect(contenedorPagina).toHaveClass('max-w-5xl');
    expect(contenedorPagina).not.toHaveClass('mx-auto');
  });

  it('con cambios sin guardar, tocar otra pestaña bloquea con Quedarse y navega con Salir', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}`, () =>
      json({
        datos: {
          id: ID,
          nombre: 'Corte Fino',
          descripcion: null,
          direccion: 'Av. Principal 10',
          telefono: '+593991234567',
          latitud: null,
          longitud: null,
          urlPortada: null,
          publicada: true,
          visibleParaClientes: true,
          fechaRegresoEn: null,
          zonaHoraria: 'America/Guayaquil',
          redesSociales: {},
        },
      }),
    );
    api.responder(`GET /barberias/${ID}/servicios`, () => json({ datos: [] }));
    const { enrutador } = renderizarPanel('/barberia');

    fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: 'Editada' } });
    const navPestanas = screen.getByRole('navigation', { name: 'Pestañas de Mi barbería' });
    fireEvent.click(within(navPestanas).getByRole('link', { name: 'Servicios' }));

    const dialogo = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Seguir editando' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(rutaActual(enrutador)).toBe('/barberia');
    expect(within(navPestanas).getByRole('link', { name: 'Datos' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    fireEvent.click(within(navPestanas).getByRole('link', { name: 'Servicios' }));
    const dialogo2 = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialogo2).getByRole('button', { name: 'Salir sin guardar' }));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/servicios'));
    expect(within(navPestanas).getByRole('link', { name: 'Servicios' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('Cuenta, apariencia, foto con respaldo, cerrar sesión y móvil (D-155, T10.357)', () => {
  it('cambia de tema con anuncio accesible, cierra con Escape devolviendo foco y cierra al navegar a Mi plan', async () => {
    simularAncho(1280);
    conSesionGuardada({ ...propietario, urlFoto: '/archivos/foto-rota.jpg' });
    const { enrutador } = renderizarPanel('/resumen');

    // Si la foto falla al cargar, muestra la inicial.
    const botonCuenta = await screen.findByTestId('boton-cuenta');
    const imgFoto = botonCuenta.querySelector('img');
    expect(imgFoto).toBeInTheDocument();
    fireEvent.error(imgFoto!);
    expect(botonCuenta.querySelector('img')).not.toBeInTheDocument();
    expect(botonCuenta).toHaveTextContent('A');

    // Abre popover y cambia apariencia.
    fireEvent.click(botonCuenta);
    const oscuro = await screen.findByRole('button', { name: 'Oscuro' });
    fireEvent.click(oscuro);
    expect(document.documentElement).toHaveAttribute('data-tema', 'oscuro');
    expect(localStorage.getItem('barberly.tema')).toBe('oscuro');
    expect(oscuro).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Apariencia: Oscuro')).toBeInTheDocument();

    // Escape cierra el popover y devuelve el foco al botón Cuenta.
    fireEvent.keyDown(oscuro, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Oscuro' })).toBeNull());
    expect(botonCuenta).toHaveFocus();

    // Navegar a Mi plan cierra el popover, marca Cuenta activa y titula Mi plan.
    fireEvent.click(botonCuenta);
    fireEvent.click(await screen.findByRole('link', { name: 'Mi plan' }));
    await waitFor(() => expect(rutaActual(enrutador)).toBe('/suscripcion'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Mi plan' })).toBeInTheDocument();
    expect(document.title).toBe('Mi plan · Barlis');
    expect(screen.getByTestId('boton-cuenta')).toHaveAttribute('data-activo', 'true');
    expect(screen.queryByRole('button', { name: 'Oscuro' })).toBeNull();
  });

  it('cerrar sesión muestra Cerrando sesión… y bloquea doble toque', async () => {
    simularAncho(1280);
    const api = conSesionGuardada(propietario);
    let resolverCierre: (r: Response) => void = () => undefined;
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () =>
        new Promise<Response>((resolve) => {
          resolverCierre = resolve;
        }),
    );
    renderizarPanel('/resumen');

    fireEvent.click(await screen.findByTestId('boton-cuenta'));
    const botonSalir = await screen.findByRole('button', { name: 'Cerrar sesión' });
    fireEvent.click(botonSalir);

    const cerrando = await screen.findByRole('button', { name: 'Cerrando sesión…' });
    expect(cerrando).toBeDisabled();
    fireEvent.click(cerrando);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);

    resolverCierre(new Response(null, { status: 204 }));
    await screen.findByRole('heading', { name: 'Hola de nuevo' });
  });

  it('en móvil la hoja muestra Cuenta directo (sin desplegable anidado) y la campana está en la barra superior', async () => {
    simularAncho(400);
    conSesionGuardada(propietario);
    renderizarPanel('/resumen');

    const boton = await screen.findByRole('button', { name: 'Abrir menú' });
    expect(screen.getAllByRole('link', { name: /Notificaciones/ })).toHaveLength(1);
    fireEvent.click(boton);

    const dialogo = await screen.findByRole('dialog');
    expect(within(dialogo).queryByTestId('boton-cuenta')).not.toBeInTheDocument();
    expect(within(dialogo).getByRole('link', { name: 'Perfil' })).toBeInTheDocument();
    expect(within(dialogo).getByRole('link', { name: 'Mi plan' })).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Oscuro' })).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();

    const menu = within(dialogo).getByRole('navigation', { name: 'Menú del panel' });
    fireEvent.click(within(menu).getByRole('link', { name: 'Mi barbería' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('T10.360: el conmutador muestra la inicial de la barbería abierto y plegado, las pestañas enfocan en tinta y las páginas sin pestañas comparten el borde izquierdo', async () => {
    simularAncho(1280);
    conSesionGuardada(propietario);
    renderizarPanel('/servicios');

    expect(await screen.findByTestId('inicial-barberia')).toHaveTextContent('C');
    const pestanaServicios = screen.getByRole('link', { name: 'Servicios' });
    expect(pestanaServicios.className).toContain('focus-visible:ring-tinta');
    expect(pestanaServicios.className).toContain('focus-visible:ring-inset');
    expect(pestanaServicios.className).not.toContain('focus-visible:ring-ring');

    // Al plegar el menú, el conmutador sigue mostrando la inicial de la barbería.
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar menú' }));
    expect(screen.getByTestId('inicial-barberia')).toHaveTextContent('C');

    // Una página sin pestañas (Mi plan) usa el mismo carril externo max-w-7xl con contenido max-w-5xl alineado a la izquierda.
    fireEvent.click(screen.getByTestId('boton-cuenta'));
    fireEvent.click(await screen.findByRole('link', { name: 'Mi plan' }));
    const h1Plan = await screen.findByRole('heading', { level: 1, name: 'Mi plan' });
    const interior = h1Plan.closest('.max-w-5xl');
    expect(interior).not.toBeNull();
    expect(interior?.className).not.toContain('mx-auto');
    expect(interior?.parentElement?.className).toContain('max-w-7xl');
    expect(interior?.parentElement?.className).toContain('mx-auto');
  });
});
