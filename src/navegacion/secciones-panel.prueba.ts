// Prueba exhaustiva de secciones-panel.ts (D-155, T10.356, T10.359):
// Recorre TODAS las rutas dentro de MarcoPanel en rutas.ts para asegurar que ninguna quede sin
// clasificar, valida separación por segmentos, pestañas de Agenda y rutas de Cuenta / Notificaciones.
import type { RouteObject } from 'react-router';
import { describe, expect, it } from 'vitest';

import { MarcoPanel } from '@/componentes/marco-panel';
import { destinoPestana, resolverRutaPanel, SECCIONES_PANEL } from '@/navegacion/secciones-panel';
import { rutas } from '@/rutas';

function encontrarMarcoPanel(lista: RouteObject[]): RouteObject | null {
  for (const ruta of lista) {
    if (ruta.Component === MarcoPanel) return ruta;
    if (ruta.children) {
      const encontrada = encontrarMarcoPanel(ruta.children);
      if (encontrada) return encontrada;
    }
  }
  return null;
}

function unirRuta(base: string, hija: string): string {
  if (hija.startsWith('/')) return hija;
  const limpiaBase = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${limpiaBase}/${hija}`;
}

function recolectarRutasHijas(nodos: RouteObject[], prefijo = ''): string[] {
  const resultado: string[] = [];
  for (const nodo of nodos) {
    if (!nodo.path) {
      if (nodo.children) resultado.push(...recolectarRutasHijas(nodo.children, prefijo));
      continue;
    }
    if (nodo.path === '*') continue;
    const completa = unirRuta(prefijo, nodo.path);
    resultado.push(completa);
    if (nodo.children) {
      resultado.push(...recolectarRutasHijas(nodo.children, completa));
    }
  }
  return resultado;
}

function concretarParametros(patron: string): string {
  return patron
    .replace(':servicioId', '11111111-1111-4111-8111-111111111111')
    .replace(':membresiaId', '22222222-2222-4222-8222-222222222222')
    .replace(':bloqueoId', '33333333-3333-4333-8333-333333333333')
    .replace(':clave', 'u:44444444-4444-4444-8444-444444444444')
    .replace(':dia', 'lunes')
    .replace(':id', '55555555-5555-4555-8555-555555555555');
}

describe('secciones-panel (D-155, T10.356)', () => {
  it('define exactamente 6 secciones principales', () => {
    expect(SECCIONES_PANEL.map((s) => s.titulo)).toEqual([
      'Resumen',
      'Agenda',
      'Devoluciones',
      'Clientes',
      'Estadísticas',
      'Mi barbería',
    ]);
  });

  it('clasifica TODAS las rutas definidas dentro de MarcoPanel en rutas.ts', () => {
    const marco = encontrarMarcoPanel(rutas);
    expect(marco?.children).toBeDefined();

    const patrones = recolectarRutasHijas(marco?.children ?? []);
    expect(patrones.length).toBeGreaterThan(20);

    for (const patron of patrones) {
      const concreta = concretarParametros(patron);
      const res = resolverRutaPanel(concreta);
      expect(res.clasificada, `Ruta sin clasificar: ${patron} (${concreta})`).toBe(true);
    }
  });

  it('clasifica páginas principales con pestañas y páginas hijas sin pestañas', () => {
    expect(resolverRutaPanel('/resumen')).toMatchObject({
      zona: 'seccion',
      mostrarPestanas: false,
      tituloDocumento: 'Resumen',
    });
    expect(resolverRutaPanel('/configurar')).toMatchObject({
      zona: 'seccion',
      mostrarPestanas: false,
      tituloDocumento: null,
    });
    expect(resolverRutaPanel('/configurar').seccion?.id).toBe('resumen');

    // Mi barbería: 5 pestañas + hijas sin pestañas.
    for (const [ruta, pestanaId] of [
      ['/barberia', 'datos'],
      ['/servicios', 'servicios'],
      ['/horarios', 'horarios'],
      ['/equipo', 'equipo'],
      ['/reglas', 'reglas'],
    ] as const) {
      const res = resolverRutaPanel(ruta);
      expect(res.seccion?.id).toBe('mi-barberia');
      expect(res.pestana?.id).toBe(pestanaId);
      expect(res.mostrarPestanas).toBe(true);
    }

    for (const hija of [
      '/servicios/nuevo',
      '/servicios/abc',
      '/equipo/invitar',
      '/equipo/abc',
      '/equipo/abc/citas',
      '/equipo/abc/horarios/lunes',
      '/horarios/cierres',
      '/horarios/cierres/nuevo',
      '/horarios/cierres/abc/editar',
      '/barberia/propiedad',
    ]) {
      const res = resolverRutaPanel(hija);
      expect(res.seccion?.id, hija).toBe('mi-barberia');
      expect(res.pestana, hija).toBeNull();
      expect(res.mostrarPestanas, hija).toBe(false);
    }

    // Clientes: compara por segmentos (/clientes-inactivos no es hija de /clientes).
    const inactivos = resolverRutaPanel('/clientes-inactivos');
    expect(inactivos.seccion?.id).toBe('clientes');
    expect(inactivos.pestana?.id).toBe('por-recuperar');
    expect(inactivos.mostrarPestanas).toBe(true);

    const resenas = resolverRutaPanel('/resenas');
    expect(resenas.seccion?.id).toBe('clientes');
    expect(resenas.pestana?.id).toBe('resenas');
    expect(resenas.mostrarPestanas).toBe(true);

    const ficha = resolverRutaPanel('/clientes/u:123');
    expect(ficha.seccion?.id).toBe('clientes');
    expect(ficha.pestana).toBeNull();
    expect(ficha.mostrarPestanas).toBe(false);

    // Agenda: Día por defecto con vista ausente o inválida; panel lateral conserva pestañas; nueva no.
    expect(resolverRutaPanel('/agenda').pestana?.id).toBe('dia');
    expect(resolverRutaPanel('/agenda', '?vista=invalida').pestana?.id).toBe('dia');
    expect(resolverRutaPanel('/agenda', '?vista=semana').pestana?.id).toBe('semana');
    expect(resolverRutaPanel('/agenda', '?vista=lista').pestana?.id).toBe('lista');

    const detalleCita = resolverRutaPanel('/agenda/citas/123', '?vista=semana');
    expect(detalleCita.seccion?.id).toBe('agenda');
    expect(detalleCita.pestana?.id).toBe('semana');
    expect(detalleCita.mostrarPestanas).toBe(true);

    const nuevaCita = resolverRutaPanel('/agenda/citas/nueva');
    expect(nuevaCita.seccion?.id).toBe('agenda');
    expect(nuevaCita.pestana).toBeNull();
    expect(nuevaCita.mostrarPestanas).toBe(false);

    // Cuenta y Notificaciones y desconocida.
    for (const ruta of ['/perfil', '/perfil/redes', '/suscripcion']) {
      const res = resolverRutaPanel(ruta);
      expect(res.zona, ruta).toBe('cuenta');
      expect(res.seccion, ruta).toBeNull();
      expect(res.mostrarPestanas, ruta).toBe(false);
    }

    expect(resolverRutaPanel('/notificaciones')).toMatchObject({
      zona: 'ninguna',
      seccion: null,
      mostrarPestanas: false,
      clasificada: true,
    });

    expect(resolverRutaPanel('/no-existe')).toMatchObject({
      zona: 'ninguna',
      seccion: null,
      mostrarPestanas: false,
      clasificada: false,
    });
  });

  it('construye enlaces de Agenda conservando fecha, barbero y estado con aParametros', () => {
    const agenda = SECCIONES_PANEL.find((s) => s.id === 'agenda')!;
    const semana = agenda.pestanas.find((p) => p.id === 'semana')!;
    const lista = agenda.pestanas.find((p) => p.id === 'lista')!;

    expect(destinoPestana(semana, '?vista=dia&fecha=2026-12-05&barbero=b1&estado=CONFIRMADA')).toBe(
      '/agenda?vista=semana&fecha=2026-12-05&barbero=b1&estado=CONFIRMADA',
    );
    expect(destinoPestana(lista, '')).toBe('/agenda?vista=lista');
  });
});
