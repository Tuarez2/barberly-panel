import type { PasoConfiguracion } from '@/api/contrato';

export function destinoPaso(paso: PasoConfiguracion): string | undefined {
  switch (paso.codigo) {
    case 'DATOS':
      return '/barberia#datos';
    case 'UBICACION':
      return '/barberia#ubicacion';
    case 'PORTADA':
      return '/barberia#portada';
    case 'SERVICIOS':
      return paso.completo ? '/servicios' : '/servicios/nuevo';
    case 'HORARIO':
      return '/horarios';
    case 'EQUIPO':
      return paso.membresiaId ? `/equipo/${paso.membresiaId}#servicios` : '/equipo/invitar';
    case 'HORARIO_BARBEROS':
      return paso.membresiaId ? `/equipo/${paso.membresiaId}#horario` : undefined;
  }
}
