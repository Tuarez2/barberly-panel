// Fuente única de verdad de navegación del panel (D-155, T10.356): 6 secciones, sus pestañas,
// título del navegador y clasificación pura por segmentos para menú, pestañas y rutas hijas.
import {
  CalendarDays,
  ChartColumn,
  CircleDollarSign,
  LayoutDashboard,
  type LucideIcon,
  Store,
  Users,
} from 'lucide-react';

import { aParametros, leerParametros, type VistaAgenda } from '@/pantallas/agenda-utilidades';
import { textos } from '@/textos';

const t = textos.panel;

export type IdSeccionPanel =
  'resumen' | 'agenda' | 'devoluciones' | 'clientes' | 'estadisticas' | 'mi-barberia';

export interface PestanaSeccion {
  id: string;
  etiqueta: string;
  ruta: string;
  vistaAgenda?: VistaAgenda;
}

export interface SeccionPanel {
  id: IdSeccionPanel;
  titulo: string;
  ruta: string;
  icono: LucideIcon;
  pestanas: readonly PestanaSeccion[];
}

export const SECCIONES_PANEL: readonly SeccionPanel[] = [
  {
    id: 'resumen',
    titulo: t.resumen,
    ruta: '/resumen',
    icono: LayoutDashboard,
    pestanas: [],
  },
  {
    id: 'agenda',
    titulo: t.agenda,
    ruta: '/agenda',
    icono: CalendarDays,
    pestanas: [
      {
        id: 'dia',
        etiqueta: textos.agenda.vistas.DIA,
        ruta: '/agenda?vista=dia',
        vistaAgenda: 'DIA',
      },
      {
        id: 'semana',
        etiqueta: textos.agenda.vistas.SEMANA,
        ruta: '/agenda?vista=semana',
        vistaAgenda: 'SEMANA',
      },
      {
        id: 'lista',
        etiqueta: textos.agenda.vistas.LISTA,
        ruta: '/agenda?vista=lista',
        vistaAgenda: 'LISTA',
      },
    ],
  },
  {
    id: 'devoluciones',
    titulo: t.devoluciones,
    ruta: '/devoluciones',
    icono: CircleDollarSign,
    pestanas: [],
  },
  {
    id: 'clientes',
    titulo: t.clientes,
    ruta: '/clientes-inactivos',
    icono: Users,
    pestanas: [
      { id: 'por-recuperar', etiqueta: t.clientesInactivos, ruta: '/clientes-inactivos' },
      { id: 'resenas', etiqueta: t.resenas, ruta: '/resenas' },
    ],
  },
  {
    id: 'estadisticas',
    titulo: t.estadisticas,
    ruta: '/estadisticas',
    icono: ChartColumn,
    pestanas: [],
  },
  {
    id: 'mi-barberia',
    titulo: t.miBarberia,
    ruta: '/barberia',
    icono: Store,
    pestanas: [
      { id: 'datos', etiqueta: t.datos, ruta: '/barberia' },
      { id: 'servicios', etiqueta: t.servicios, ruta: '/servicios' },
      { id: 'horarios', etiqueta: t.horarios, ruta: '/horarios' },
      { id: 'equipo', etiqueta: t.equipo, ruta: '/equipo' },
      { id: 'reglas', etiqueta: t.reglas, ruta: '/reglas' },
    ],
  },
] as const;

const POR_ID: Record<IdSeccionPanel, SeccionPanel> = {
  resumen: SECCIONES_PANEL[0]!,
  agenda: SECCIONES_PANEL[1]!,
  devoluciones: SECCIONES_PANEL[2]!,
  clientes: SECCIONES_PANEL[3]!,
  estadisticas: SECCIONES_PANEL[4]!,
  'mi-barberia': SECCIONES_PANEL[5]!,
};

function buscarPestana(seccion: SeccionPanel, id: string): PestanaSeccion {
  const encontrada = seccion.pestanas.find((p) => p.id === id);
  if (!encontrada) throw new Error(`Pestaña no encontrada: ${seccion.id}/${id}`);
  return encontrada;
}

export type ZonaPanel = 'seccion' | 'cuenta' | 'ninguna';

export interface ResolucionRutaPanel {
  zona: ZonaPanel;
  seccion: SeccionPanel | null;
  pestana: PestanaSeccion | null;
  mostrarPestanas: boolean;
  /** Título fijo para páginas principales (si es null, Pagina usa su propio `titulo`). */
  tituloDocumento: string | null;
  /** False solo para rutas desconocidas (*). Permite verificar cobertura exhaustiva en pruebas. */
  clasificada: boolean;
}

function segmentosDe(pathname: string): string[] {
  const sinConsulta = pathname.split(/[?#]/, 1)[0] ?? '';
  return sinConsulta.split('/').filter(Boolean);
}

/** Construye el href de una pestaña; en Agenda conserva fecha, barbero y estado con aParametros. */
export function destinoPestana(pestana: PestanaSeccion, search: string): string {
  if (!pestana.vistaAgenda) return pestana.ruta;
  const actual = leerParametros(new URLSearchParams(search), '');
  const params = aParametros({ ...actual, vista: pestana.vistaAgenda });
  return `/agenda?${params.toString()}`;
}

export function resolverRutaPanel(pathname: string, search = ''): ResolucionRutaPanel {
  const seg = segmentosDe(pathname);
  const primero = seg[0];
  const segundo = seg[1];
  const tercero = seg[2];
  const cuarto = seg[3];

  if (seg.length === 1) {
    switch (primero) {
      case 'resumen':
        return {
          zona: 'seccion',
          seccion: POR_ID.resumen,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: t.resumen,
          clasificada: true,
        };
      case 'configurar':
        return {
          zona: 'seccion',
          seccion: POR_ID.resumen,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: null,
          clasificada: true,
        };
      case 'agenda': {
        const vista = leerParametros(new URLSearchParams(search), '').vista;
        const pestana =
          POR_ID.agenda.pestanas.find((p) => p.vistaAgenda === vista) ?? POR_ID.agenda.pestanas[0]!;
        return {
          zona: 'seccion',
          seccion: POR_ID.agenda,
          pestana,
          mostrarPestanas: true,
          tituloDocumento: t.agenda,
          clasificada: true,
        };
      }
      case 'devoluciones':
        return {
          zona: 'seccion',
          seccion: POR_ID.devoluciones,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: t.devoluciones,
          clasificada: true,
        };
      case 'clientes-inactivos':
        return {
          zona: 'seccion',
          seccion: POR_ID.clientes,
          pestana: buscarPestana(POR_ID.clientes, 'por-recuperar'),
          mostrarPestanas: true,
          tituloDocumento: t.clientesInactivos,
          clasificada: true,
        };
      case 'resenas':
        return {
          zona: 'seccion',
          seccion: POR_ID.clientes,
          pestana: buscarPestana(POR_ID.clientes, 'resenas'),
          mostrarPestanas: true,
          tituloDocumento: t.resenas,
          clasificada: true,
        };
      case 'estadisticas':
        return {
          zona: 'seccion',
          seccion: POR_ID.estadisticas,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: t.estadisticas,
          clasificada: true,
        };
      case 'barberia':
        return {
          zona: 'seccion',
          seccion: POR_ID['mi-barberia'],
          pestana: buscarPestana(POR_ID['mi-barberia'], 'datos'),
          mostrarPestanas: true,
          tituloDocumento: t.datos,
          clasificada: true,
        };
      case 'servicios':
        return {
          zona: 'seccion',
          seccion: POR_ID['mi-barberia'],
          pestana: buscarPestana(POR_ID['mi-barberia'], 'servicios'),
          mostrarPestanas: true,
          tituloDocumento: t.servicios,
          clasificada: true,
        };
      case 'horarios':
        return {
          zona: 'seccion',
          seccion: POR_ID['mi-barberia'],
          pestana: buscarPestana(POR_ID['mi-barberia'], 'horarios'),
          mostrarPestanas: true,
          tituloDocumento: t.horarios,
          clasificada: true,
        };
      case 'equipo':
        return {
          zona: 'seccion',
          seccion: POR_ID['mi-barberia'],
          pestana: buscarPestana(POR_ID['mi-barberia'], 'equipo'),
          mostrarPestanas: true,
          tituloDocumento: t.equipo,
          clasificada: true,
        };
      case 'reglas':
        return {
          zona: 'seccion',
          seccion: POR_ID['mi-barberia'],
          pestana: buscarPestana(POR_ID['mi-barberia'], 'reglas'),
          mostrarPestanas: true,
          tituloDocumento: t.reglas,
          clasificada: true,
        };
      case 'perfil':
        return {
          zona: 'cuenta',
          seccion: null,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: t.perfil,
          clasificada: true,
        };
      case 'suscripcion':
        return {
          zona: 'cuenta',
          seccion: null,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: t.miPlan,
          clasificada: true,
        };
      case 'notificaciones':
        return {
          zona: 'ninguna',
          seccion: null,
          pestana: null,
          mostrarPestanas: false,
          tituloDocumento: t.notificaciones,
          clasificada: true,
        };
      default:
        break;
    }
  }

  // Rutas hijas de Agenda.
  if (primero === 'agenda' && segundo === 'citas' && tercero) {
    if (seg.length === 3 && tercero === 'nueva') {
      return {
        zona: 'seccion',
        seccion: POR_ID.agenda,
        pestana: null,
        mostrarPestanas: false,
        tituloDocumento: null,
        clasificada: true,
      };
    }
    const esDetalleCita =
      seg.length === 3 ||
      (seg.length === 4 && (cuarto === 'reasignar' || cuarto === 'cambiar-servicio'));
    if (esDetalleCita) {
      const vista = leerParametros(new URLSearchParams(search), '').vista;
      const pestana =
        POR_ID.agenda.pestanas.find((p) => p.vistaAgenda === vista) ?? POR_ID.agenda.pestanas[0]!;
      return {
        zona: 'seccion',
        seccion: POR_ID.agenda,
        pestana,
        mostrarPestanas: true,
        tituloDocumento: t.agenda,
        clasificada: true,
      };
    }
  }

  // Rutas hijas de Clientes (segmento exacto 'clientes', distinto de 'clientes-inactivos').
  if (primero === 'clientes' && seg.length === 2) {
    return {
      zona: 'seccion',
      seccion: POR_ID.clientes,
      pestana: null,
      mostrarPestanas: false,
      tituloDocumento: null,
      clasificada: true,
    };
  }

  // Rutas hijas de Mi barbería.
  const esHijaMiBarberia =
    (primero === 'barberia' && seg.length === 2 && segundo === 'propiedad') ||
    (primero === 'servicios' && seg.length === 2) ||
    (primero === 'horarios' &&
      segundo === 'cierres' &&
      (seg.length === 2 ||
        (seg.length === 3 && tercero === 'nuevo') ||
        (seg.length === 4 && cuarto === 'editar'))) ||
    (primero === 'equipo' &&
      (seg.length === 2 ||
        (seg.length === 3 && tercero === 'citas') ||
        (seg.length === 4 && tercero === 'horarios')));

  if (esHijaMiBarberia) {
    return {
      zona: 'seccion',
      seccion: POR_ID['mi-barberia'],
      pestana: null,
      mostrarPestanas: false,
      tituloDocumento: null,
      clasificada: true,
    };
  }

  // Rutas hijas de Cuenta.
  if (primero === 'perfil' && seg.length === 2 && segundo === 'redes') {
    return {
      zona: 'cuenta',
      seccion: null,
      pestana: null,
      mostrarPestanas: false,
      tituloDocumento: null,
      clasificada: true,
    };
  }

  return {
    zona: 'ninguna',
    seccion: null,
    pestana: null,
    mostrarPestanas: false,
    tituloDocumento: null,
    clasificada: false,
  };
}
