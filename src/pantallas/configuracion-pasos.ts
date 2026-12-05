// Ícono y pantalla de cada paso de "Configura tu barbería" (panel-2.md, PNL-03).
import {
  CalendarClock,
  Clock,
  Image,
  type LucideIcon,
  MapPin,
  Scissors,
  Store,
  Users,
} from 'lucide-react';

import type { PasoConfiguracion } from '@/api/contrato';

export const DESTINO_PASO: Record<
  PasoConfiguracion['codigo'],
  { ruta: string; Icono: LucideIcon }
> = {
  DATOS: { ruta: '/barberia', Icono: Store },
  SERVICIOS: { ruta: '/servicios/nuevo', Icono: Scissors },
  HORARIO: { ruta: '/horarios', Icono: Clock },
  EQUIPO: { ruta: '/equipo', Icono: Users },
  HORARIO_BARBEROS: { ruta: '/equipo', Icono: CalendarClock },
  PORTADA: { ruta: '/barberia', Icono: Image },
  UBICACION: { ruta: '/barberia', Icono: MapPin },
};
