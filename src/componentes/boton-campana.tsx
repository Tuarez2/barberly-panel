// Campana de notificaciones única del panel (D-84, D-155): en la barra superior en móvil y al
// final de las acciones del encabezado en escritorio/tablet.
import { Bell } from 'lucide-react';
import { Link } from 'react-router';

import { Button } from '@/componentes/ui/button';
import { etiquetaContadorNotificaciones } from '@/pantallas/notificaciones-utilidades';
import { textos } from '@/textos';

export function BotonCampana({ noLeidas }: { noLeidas: number }) {
  const { notificaciones, notificacionesSinLeer } = textos.panel;
  const etiqueta =
    noLeidas > 0 ? `${notificaciones}, ${notificacionesSinLeer(noLeidas)}` : notificaciones;

  return (
    <Button asChild variant="outline" size="icon" className="relative shrink-0">
      <Link to="/notificaciones" aria-label={etiqueta} title={notificaciones}>
        <Bell aria-hidden="true" strokeWidth={1.75} className="size-5" />
        {noLeidas > 0 ? (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 inline-flex min-w-4 items-center justify-center rounded-total bg-primario px-1 text-xs leading-4 font-semibold text-sobre-primario"
          >
            {etiquetaContadorNotificaciones(noLeidas)}
          </span>
        ) : null}
      </Link>
    </Button>
  );
}
