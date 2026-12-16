// Marco 2.0 y rutas (PNL-01, D-10, AUT-09): redirecciones, 404, aria-current y los tres modos.
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CLAVE_BARBERIA_ACTIVA } from '@/sesion/almacen-barberia-activa';
import { conSesionGuardada, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const propietario = perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1)]);

// Simula el ancho de la ventana para matchMedia (min-width).
function simularAncho(ancho: number) {
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    matches: ancho >= Number(/(\d+)px/.exec(consulta)?.[1] ?? 0),
    media: consulta,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

afterEach(() => vi.unstubAllGlobals());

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
    await screen.findByRole('heading', { name: 'Servicios' });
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

  it('una ruta desconocida muestra la 404 con Ir al Resumen', async () => {
    conSesionGuardada(propietario);
    const { enrutador } = renderizarPanel('/no-existe');
    expect(await screen.findByText('No encontramos esta página.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ir al Resumen' }));
    await screen.findByRole('heading', { name: 'Hola, Ana Pérez' });
    expect(rutaActual(enrutador)).toBe('/resumen');
  });
});

describe('Marco del panel', () => {
  it('el item activo lleva aria-current y un unico main; hay enlace para saltar', async () => {
    conSesionGuardada(propietario);
    renderizarPanel('/servicios');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(within(menu).getByRole('link', { name: 'Servicios' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(menu).getByRole('link', { name: 'Resumen' })).not.toHaveAttribute('aria-current');
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute(
      'href',
      '#contenido',
    );
    expect(within(menu).getByText('Negocio')).toBeInTheDocument();
    expect(within(menu).getByText('Configuración')).toBeInTheDocument();
  });

  it('recuerda los grupos plegados y guarda el tema elegido desde Resumen (T9.16)', async () => {
    simularAncho(1366);
    conSesionGuardada(propietario);
    localStorage.setItem('barberly.menu.negocio', 'plegado');
    try {
      renderizarPanel('/resumen');
      const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
      const negocio = within(menu).getByRole('button', { name: 'Negocio' });
      expect(negocio).toHaveAttribute('aria-expanded', 'false');
      expect(within(menu).queryByRole('link', { name: 'Agenda' })).not.toBeInTheDocument();
      fireEvent.click(negocio);
      expect(within(menu).getByRole('link', { name: 'Agenda' })).toBeInTheDocument();
      expect(localStorage.getItem('barberly.menu.negocio')).toBe('abierto');

      const apariencia = screen.getByRole('button', { name: 'Apariencia, Sistema' });
      expect(screen.getByRole('heading', { level: 1 }).closest('header')).toContainElement(
        apariencia,
      );
      expect(menu.closest('aside')).not.toContainElement(apariencia);
      fireEvent.click(apariencia);
      fireEvent.click(await screen.findByRole('button', { name: 'Oscuro' }));
      expect(document.documentElement).toHaveAttribute('data-tema', 'oscuro');
      expect(localStorage.getItem('barberly.tema')).toBe('oscuro');
      fireEvent.click(screen.getByRole('button', { name: 'Apariencia, Oscuro' }));
      fireEvent.click(await screen.findByRole('button', { name: 'Sistema' }));
      expect(document.documentElement).not.toHaveAttribute('data-tema');
      expect(localStorage.getItem('barberly.tema')).toBe('sistema');
    } finally {
      document.documentElement.removeAttribute('data-tema');
      localStorage.removeItem('barberly.tema');
      localStorage.removeItem('barberly.menu.negocio');
    }
  });

  it('el conmutador lista las barberias propias y cambia la activa', async () => {
    const barba = membresia('PROPIETARIO', 'Barba Negra', 2);
    conSesionGuardada(perfilCon([membresia('PROPIETARIO', 'Corte Fino', 1), barba]));
    localStorage.setItem(CLAVE_BARBERIA_ACTIVA, barba.id);
    renderizarPanel('/resumen');
    fireEvent.click(await screen.findByRole('button', { name: /Barba Negra/ }));
    const lista = within(await screen.findByRole('list', { name: 'Barbería activa' }));
    fireEvent.click(lista.getByRole('button', { name: 'Corte Fino' }));
    expect(await screen.findByTestId('barberia-activa')).toHaveTextContent('Corte Fino');
  });

  it('>= lg: menu completo con texto', async () => {
    simularAncho(1280);
    conSesionGuardada(propietario);
    renderizarPanel('/resumen');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(within(menu).getByText('Horarios y cierres')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir menú' })).not.toBeInTheDocument();
  });

  it('md a lg: solo iconos con aria-label', async () => {
    simularAncho(800);
    conSesionGuardada(propietario);
    renderizarPanel('/resumen');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(within(menu).getByRole('link', { name: 'Horarios y cierres' })).toBeInTheDocument();
    expect(within(menu).queryByText('Horarios y cierres')).not.toBeInTheDocument();
    expect(within(menu).queryByText('Negocio')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Abrir menú' })).not.toBeInTheDocument();
  });

  it('< md: barra superior con boton que abre y cierra la hoja', async () => {
    simularAncho(400);
    conSesionGuardada(propietario);
    renderizarPanel('/resumen');
    const boton = await screen.findByRole('button', { name: 'Abrir menú' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('navigation', { name: 'Menú del panel' })).not.toBeInTheDocument();

    fireEvent.click(boton);
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(boton).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(screen.getByRole('dialog')).queryByRole('link', { name: /Notificaciones/ }),
    ).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('dialog')).queryByRole('button', { name: /Apariencia/ }),
    ).not.toBeInTheDocument();

    fireEvent.click(within(menu).getByRole('link', { name: 'Equipo' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir menú' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('muestra el wordmark Barlis y Por recuperar en el menú, con la barra fija a la altura de la ventana (T8.62, T8.67)', async () => {
    simularAncho(1280);
    conSesionGuardada(
      perfilCon([membresia('PROPIETARIO', 'Barbería Artesanal del Centro Histórico', 1)]),
    );
    const { container } = renderizarPanel('/resumen');
    const menu = await screen.findByRole('navigation', { name: 'Menú del panel' });

    const aside = container.querySelector('aside');
    expect(aside).toBeInTheDocument();
    expect(within(aside as HTMLElement).getByRole('img', { name: 'Barlis' })).toBeInTheDocument();
    expect(container.querySelector('aside img[src="/icono-web-192.png"]')).not.toBeInTheDocument();
    expect(aside).toHaveClass('sticky', 'top-0', 'h-dvh', 'overflow-hidden');
    expect(menu).toHaveClass('overflow-y-auto');
    expect(aside).toContainElement(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(within(aside as HTMLElement).getByRole('link', { name: /Perfil/ })).toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: 'Por recuperar' })).toBeInTheDocument();
    const botonBarberia = screen.getByRole('button', {
      name: /Barbería Artesanal del Centro Histórico/,
    });
    expect(botonBarberia).toHaveAttribute('title', 'Barbería Artesanal del Centro Histórico');
  });
});
