#!/usr/bin/env node
/**
 * Capturas visuales y auditoría de accesibilidad del panel web con Playwright + axe-core (E4B.R, T8.74, D-25).
 *
 * No levanta servidores: exige que el panel y la API ya estén corriendo.
 * Las credenciales de prueba se leen exclusivamente de variables de entorno del proceso
 * (nunca de archivos .env) y los IDs dinámicos salen de la sesión real de la API.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import AxeBuilder from '@axe-core/playwright';
import { chromium } from '@playwright/test';

const DIR_ACTUAL = resolve(fileURLToPath(import.meta.url), '..');
const DIR_CAPTURAS = join(DIR_ACTUAL, 'capturas');

const URL_PANEL = (process.env.AUDITORIA_URL_PANEL ?? 'http://localhost:5173').replace(/\/+$/, '');
const URL_API = (process.env.AUDITORIA_URL_API ?? 'http://localhost:3000').replace(/\/+$/, '');
const CORREO_PROPIETARIO = process.env.AUDITORIA_PROPIETARIO_CORREO?.trim() ?? '';
const CLAVE_PROPIETARIO = process.env.AUDITORIA_PROPIETARIO_CLAVE ?? '';

const VIEWPORTS = [
  { nombre: 'escritorio', width: 1440, height: 900 },
  { nombre: 'movil', width: 390, height: 844 },
];

const TEMAS = [
  { nombre: 'claro', colorScheme: 'light' },
  { nombre: 'oscuro', colorScheme: 'dark' },
];

const RUTAS_PUBLICAS = [
  { id: 'iniciar-sesion', ruta: '/iniciar-sesion' },
  { id: 'registro', ruta: '/registro' },
  { id: 'recuperar-clave', ruta: '/recuperar-clave' },
  { id: 'terminos', ruta: '/terminos' },
  { id: 'privacidad', ruta: '/privacidad' },
  { id: 'eliminar-cuenta', ruta: '/eliminar-cuenta' },
  { id: 'accion-cuenta', ruta: '/accion-cuenta' },
];

const RUTAS_PROPIETARIO_BASE = [
  { id: 'resumen', ruta: '/resumen' },
  { id: 'notificaciones', ruta: '/notificaciones' },
  { id: 'registrar-barberia', ruta: '/registrar-barberia' },
  { id: 'configurar', ruta: '/configurar' },
  { id: 'agenda', ruta: '/agenda' },
  { id: 'agenda-nueva', ruta: '/agenda/citas/nueva' },
  { id: 'estadisticas', ruta: '/estadisticas' },
  { id: 'barberia', ruta: '/barberia' },
  { id: 'resenas', ruta: '/resenas' },
  { id: 'clientes-inactivos', ruta: '/clientes-inactivos' },
  { id: 'servicios', ruta: '/servicios' },
  { id: 'servicios-nuevo', ruta: '/servicios/nuevo' },
  { id: 'equipo', ruta: '/equipo' },
  { id: 'equipo-invitar', ruta: '/equipo/invitar' },
  { id: 'horarios', ruta: '/horarios' },
  { id: 'horarios-cierres', ruta: '/horarios/cierres' },
  { id: 'horarios-cierres-nuevo', ruta: '/horarios/cierres/nuevo' },
  { id: 'reglas', ruta: '/reglas' },
  { id: 'perfil', ruta: '/perfil' },
  { id: 'elegir-barberia', ruta: '/elegir-barberia' },
];

async function comprobarServidor(url, nombre) {
  try {
    const respuesta = await fetch(url, { signal: AbortSignal.timeout(4000) });
    return { ok: respuesta.ok, estado: respuesta.status };
  } catch (error) {
    return {
      ok: false,
      estado: 0,
      detalle: `${nombre} no responde en ${url} (${error instanceof Error ? error.message : String(error)})`,
    };
  }
}

async function pedirApi(ruta, tokenAcceso) {
  const respuesta = await fetch(`${URL_API}/api/v1${ruta}`, {
    headers: { Authorization: `Bearer ${tokenAcceso}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!respuesta.ok) return null;
  const cuerpo = await respuesta.json();
  return cuerpo?.datos ?? null;
}

function fechaIsoDesplazada(dias) {
  const fecha = new Date(Date.now() + dias * 86_400_000);
  return fecha.toISOString().slice(0, 10);
}

async function resolverRutasDinamicas(tokenAcceso, usuario) {
  const dinamicas = [];
  const omitidas = [];
  const membresias = Array.isArray(usuario?.membresias) ? usuario.membresias : [];
  const propietaria = membresias.find(
    (m) => m.rol === 'PROPIETARIO' && (!m.estado || m.estado === 'ACTIVO'),
  );
  const barberiaId = propietaria?.barberia?.id ?? propietaria?.barberiaId ?? null;

  if (!barberiaId) {
    omitidas.push({
      ruta: 'dinámicas de barbería',
      motivo: 'La cuenta no tiene una membresía PROPIETARIO activa en la sesión.',
    });
    return { dinamicas, omitidas, barberiaId: null };
  }

  const desde = fechaIsoDesplazada(-180);
  const hasta = fechaIsoDesplazada(180);
  const [servicios, personal, citas] = await Promise.all([
    pedirApi(`/barberias/${barberiaId}/servicios?incluirInactivos=true`, tokenAcceso),
    pedirApi(`/barberias/${barberiaId}/personal`, tokenAcceso),
    pedirApi(`/barberias/${barberiaId}/citas?desde=${desde}&hasta=${hasta}&limite=20`, tokenAcceso),
  ]);

  const primerServicio = Array.isArray(servicios) ? servicios[0] : null;
  if (primerServicio?.id) {
    dinamicas.push({ id: 'servicio-editar', ruta: `/servicios/${primerServicio.id}` });
  } else {
    omitidas.push({
      ruta: '/servicios/:servicioId',
      motivo: 'Sin servicios en la barbería activa.',
    });
  }

  const primerMiembro = Array.isArray(personal)
    ? (personal.find((p) => p.rol === 'BARBERO') ?? personal[0])
    : null;
  const membresiaId = primerMiembro?.membresiaId ?? primerMiembro?.id ?? null;
  if (membresiaId) {
    dinamicas.push({ id: 'equipo-detalle', ruta: `/equipo/${membresiaId}` });
    dinamicas.push({ id: 'equipo-citas', ruta: `/equipo/${membresiaId}/citas` });
  } else {
    omitidas.push({ ruta: '/equipo/:membresiaId', motivo: 'Sin personal en la barbería activa.' });
  }

  const listaCitas = Array.isArray(citas) ? citas : [];
  const primeraCita =
    listaCitas.find((c) => c.estado === 'CONFIRMADA' || c.estado === 'PENDIENTE') ??
    listaCitas[0] ??
    null;
  if (primeraCita?.id) {
    dinamicas.push({ id: 'agenda-cita-detalle', ruta: `/agenda/citas/${primeraCita.id}` });
    dinamicas.push({
      id: 'agenda-cita-reasignar',
      ruta: `/agenda/citas/${primeraCita.id}/reasignar`,
    });
  } else {
    omitidas.push({ ruta: '/agenda/citas/:id', motivo: 'Sin citas en la barbería activa.' });
  }

  return { dinamicas, omitidas, barberiaId };
}

async function esperarEstable(pagina) {
  await pagina.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  await pagina.waitForTimeout(450);
}

async function iniciarSesionPanel(pagina) {
  let tokenAcceso = null;
  let usuario = null;

  const escucha = async (respuesta) => {
    const url = respuesta.url();
    if (url.includes('/api/v1/autenticacion/firebase') && respuesta.status() === 200) {
      const json = await respuesta.json().catch(() => null);
      if (json?.datos?.tokenAcceso) tokenAcceso = json.datos.tokenAcceso;
      if (json?.datos?.usuario) usuario = json.datos.usuario;
    } else if (url.includes('/api/v1/usuarios/yo') && respuesta.status() === 200) {
      const json = await respuesta.json().catch(() => null);
      if (json?.datos) usuario = json.datos;
    }
  };

  pagina.on('response', escucha);
  try {
    await pagina.goto(`${URL_PANEL}/iniciar-sesion`, { waitUntil: 'domcontentloaded' });
    await esperarEstable(pagina);
    await pagina.locator('input[type="email"]').fill(CORREO_PROPIETARIO);
    await pagina.locator('input[type="password"]').fill(CLAVE_PROPIETARIO);
    await pagina.locator('button[type="submit"]').click();
    await pagina.waitForURL((u) => !u.pathname.includes('/iniciar-sesion'), { timeout: 15000 });
    await esperarEstable(pagina);

    if (pagina.url().includes('/elegir-barberia')) {
      const primerBotonBarberia = pagina.locator('main button, main a').first();
      if (await primerBotonBarberia.isVisible().catch(() => false)) {
        await primerBotonBarberia.click();
        await esperarEstable(pagina);
      }
    }
  } finally {
    pagina.off('response', escucha);
  }

  // T8.81: siempre cargar /usuarios/yo para obtener las membresias reales de la sesion.
  if (tokenAcceso) {
    const perfil = await pedirApi('/usuarios/yo', tokenAcceso);
    if (perfil) usuario = perfil;
  }

  return { tokenAcceso, usuario };
}

function formatearResumenAxe(resultadosAxe) {
  const totalViolaciones = resultadosAxe.reduce((acc, r) => acc + r.violaciones.length, 0);
  const lineas = [
    '# Informe de accesibilidad del panel web (axe-core)',
    '',
    `- **Rutas evaluadas (combinación ruta × tema):** ${resultadosAxe.length}`,
    `- **Total de violaciones WCAG 2.1 AA:** ${totalViolaciones}`,
    '',
  ];

  if (totalViolaciones === 0) {
    lineas.push('_Sin violaciones detectadas por axe-core en las rutas evaluadas._');
    return `${lineas.join('\n')}\n`;
  }

  lineas.push('| Ruta | Tema | Impacto | Regla | Nodos | Ayuda |');
  lineas.push('| --- | --- | --- | --- | ---: | --- |');
  for (const r of resultadosAxe) {
    for (const v of r.violaciones) {
      lineas.push(
        `| \`${r.ruta}\` | ${r.tema} | ${v.impacto} | \`${v.id}\` | ${v.nodos.length} | ${v.ayuda} |`,
      );
    }
  }
  return `${lineas.join('\n')}\n`;
}

async function main() {
  const [estadoPanel, estadoApi] = await Promise.all([
    comprobarServidor(URL_PANEL, 'Panel web'),
    comprobarServidor(`${URL_API}/api/v1/salud`, 'API'),
  ]);

  if (!estadoPanel.ok || !estadoApi.ok) {
    if (!estadoPanel.ok)
      console.error(
        `[capturas] ${estadoPanel.detalle ?? `Panel web devolvió HTTP ${estadoPanel.estado}`}`,
      );
    if (!estadoApi.ok)
      console.error(`[capturas] ${estadoApi.detalle ?? `API devolvió HTTP ${estadoApi.estado}`}`);
    console.error('[capturas] Levanta la API y el panel web antes de ejecutar `npm run capturas`.');
    process.exitCode = 1;
    return;
  }

  mkdirSync(DIR_CAPTURAS, { recursive: true });

  const navegador = await chromium.launch({ headless: true });
  const capturas = [];
  const resultadosAxe = [];
  const omitidas = [];

  try {
    // 1. Rutas públicas (sin sesión)
    for (const tema of TEMAS) {
      for (const vp of VIEWPORTS) {
        const contexto = await navegador.newContext({
          viewport: { width: vp.width, height: vp.height },
          colorScheme: tema.colorScheme,
          locale: 'es-EC',
        });
        const pagina = await contexto.newPage();
        for (const entrada of RUTAS_PUBLICAS) {
          await pagina.goto(`${URL_PANEL}${entrada.ruta}`, { waitUntil: 'domcontentloaded' });
          await esperarEstable(pagina);
          const archivo = `${entrada.id}-${vp.nombre}-${tema.nombre}.png`;
          await pagina.screenshot({ path: join(DIR_CAPTURAS, archivo), fullPage: true });
          capturas.push({
            id: entrada.id,
            ruta: entrada.ruta,
            viewport: vp.nombre,
            tema: tema.nombre,
            archivo,
          });

          if (vp.nombre === 'escritorio') {
            const axe = await new AxeBuilder({ page: pagina })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
              .analyze();
            resultadosAxe.push({
              id: entrada.id,
              ruta: entrada.ruta,
              tema: tema.nombre,
              violaciones: axe.violations.map((v) => ({
                id: v.id,
                impacto: v.impact ?? 'desconocido',
                ayuda: v.help,
                nodos: v.nodes.map((n) => n.target.join(' ')),
              })),
            });
          }
        }
        await contexto.close();
      }
    }

    // 2. Rutas autenticadas del propietario (solo si se proporcionan credenciales por entorno)
    if (!CORREO_PROPIETARIO || !CLAVE_PROPIETARIO) {
      omitidas.push({
        ruta: 'rutas autenticadas del propietario',
        motivo:
          'Define AUDITORIA_PROPIETARIO_CORREO y AUDITORIA_PROPIETARIO_CLAVE en el entorno para capturar las pantallas con sesión.',
      });
    } else {
      for (const tema of TEMAS) {
        for (const vp of VIEWPORTS) {
          const contexto = await navegador.newContext({
            viewport: { width: vp.width, height: vp.height },
            colorScheme: tema.colorScheme,
            locale: 'es-EC',
          });
          const pagina = await contexto.newPage();
          const { tokenAcceso, usuario } = await iniciarSesionPanel(pagina);
          const { dinamicas, omitidas: omitidasDinamicas } = tokenAcceso
            ? await resolverRutasDinamicas(tokenAcceso, usuario)
            : {
                dinamicas: [],
                omitidas: [
                  {
                    ruta: 'rutas dinámicas (:id)',
                    motivo: 'No se capturó el token de acceso tras iniciar sesión.',
                  },
                ],
              };

          if (tema.nombre === 'claro' && vp.nombre === 'escritorio') {
            omitidas.push(...omitidasDinamicas);
          }

          const rutasSesion = [...RUTAS_PROPIETARIO_BASE, ...dinamicas];
          for (const entrada of rutasSesion) {
            await pagina.goto(`${URL_PANEL}${entrada.ruta}`, { waitUntil: 'domcontentloaded' });
            await esperarEstable(pagina);
            const archivo = `${entrada.id}-${vp.nombre}-${tema.nombre}.png`;
            await pagina.screenshot({ path: join(DIR_CAPTURAS, archivo), fullPage: true });
            capturas.push({
              id: entrada.id,
              ruta: entrada.ruta,
              viewport: vp.nombre,
              tema: tema.nombre,
              archivo,
            });

            if (vp.nombre === 'escritorio') {
              const axe = await new AxeBuilder({ page: pagina })
                .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
                .analyze();
              resultadosAxe.push({
                id: entrada.id,
                ruta: entrada.ruta,
                tema: tema.nombre,
                violaciones: axe.violations.map((v) => ({
                  id: v.id,
                  impacto: v.impact ?? 'desconocido',
                  ayuda: v.help,
                  nodos: v.nodes.map((n) => n.target.join(' ')),
                })),
              });
            }
          }
          await contexto.close();
        }
      }
    }
  } finally {
    await navegador.close();
  }

  const manifiesto = {
    generadoEn: new Date().toISOString(),
    panelUrl: URL_PANEL,
    apiUrl: URL_API,
    totalCapturas: capturas.length,
    totalEvaluacionesAxe: resultadosAxe.length,
    totalViolacionesAxe: resultadosAxe.reduce((acc, r) => acc + r.violaciones.length, 0),
    omitidas,
    capturas,
  };

  writeFileSync(
    join(DIR_CAPTURAS, 'manifiesto.json'),
    `${JSON.stringify(manifiesto, null, 2)}\n`,
    'utf8',
  );
  writeFileSync(
    join(DIR_CAPTURAS, 'accesibilidad.json'),
    `${JSON.stringify(resultadosAxe, null, 2)}\n`,
    'utf8',
  );
  writeFileSync(join(DIR_CAPTURAS, 'accesibilidad.md'), formatearResumenAxe(resultadosAxe), 'utf8');

  console.log(
    `[capturas] Listo: ${capturas.length} capturas y ${resultadosAxe.length} análisis axe-core en pruebas-e2e/capturas/.`,
  );
  if (omitidas.length > 0) {
    console.log(`[capturas] Rutas omitidas (${omitidas.length}):`);
    for (const o of omitidas) console.log(`  - ${o.ruta}: ${o.motivo}`);
  }
}

main().catch((error) => {
  console.error(
    '[capturas] Error inesperado:',
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
});
