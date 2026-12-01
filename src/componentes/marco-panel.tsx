// Marco de escritorio del panel (D-10, Hueco 6 de pantallas.md, identidad-visual.md §10): menu
// lateral sobre la superficie con la barberia activa (AUT-09) y el contenido sobre el fondo. En
// pantallas angostas el menu queda arriba. En el enlace activo solo el icono es rojo (§2).
import { House, type LucideIcon, SlidersHorizontal, User } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';

import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface Enlace {
  ruta: string;
  texto: string;
  Icono: LucideIcon;
  exacto?: boolean;
}

const ENLACES: Enlace[] = [
  { ruta: '/', texto: textos.panel.inicio, Icono: House, exacto: true },
  { ruta: '/gestion', texto: textos.panel.gestion, Icono: SlidersHorizontal },
  { ruta: '/perfil/editar', texto: textos.panel.perfil, Icono: User },
];

export function MarcoPanel() {
  const { propias, membresia } = useBarberiaActiva();

  return (
    <div className="min-h-dvh bg-fondo md:flex">
      <aside className="flex flex-col gap-6 border-b border-borde bg-superficie px-5 py-6 md:sticky md:top-0 md:h-dvh md:w-64 md:shrink-0 md:border-r md:border-b-0">
        <div>
          <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>{textos.marca.etiqueta}</p>
          <p className={cn(tipografia.titulo, 'text-tinta')}>{textos.marca.nombre}</p>
          <div aria-hidden="true" className="mt-2 h-px w-12 bg-acento" />
        </div>
        <div>
          <p className={cn(tipografia.etiqueta, 'text-texto-secundario')}>
            {textos.panel.barberiaActiva}
          </p>
          <p className={cn(tipografia.cuerpoFuerte, 'mt-1 text-tinta')}>
            {membresia?.barberia.nombre}
          </p>
          {propias.length > 1 ? (
            <Link
              to="/elegir-barberia"
              className={cn(
                tipografia.textoChico,
                'font-semibold text-texto-primario hover:underline',
              )}
            >
              {textos.panel.cambiarBarberia}
            </Link>
          ) : null}
        </div>
        <nav aria-label={textos.panel.menu}>
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {ENLACES.map(({ ruta, texto, Icono, exacto }) => (
              <li key={ruta}>
                <NavLink
                  to={ruta}
                  end={exacto}
                  className={({ isActive }) =>
                    cn(
                      tipografia.cuerpo,
                      'group flex items-center gap-3 rounded-boton px-3 py-2 text-texto-secundario transition-colors hover:bg-fondo hover:text-tinta',
                      isActive && 'active bg-fondo font-semibold text-tinta',
                    )
                  }
                >
                  <Icono
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="size-5 group-[.active]:text-primario"
                  />
                  {texto}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <BotonCerrarSesion className="md:mt-auto" />
      </aside>
      <main className="flex-1 px-5 py-8 md:px-10 md:py-10">
        <div className="mx-auto w-full max-w-3xl">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
