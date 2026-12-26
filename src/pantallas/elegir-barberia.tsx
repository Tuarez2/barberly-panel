// /elegir-barberia (AUT-09, E4B.P T8.62; nodo 22:1886): el propietario con varias barberias elige
// la activa. Cada fila muestra nombre, dirección (obtenida de GET /barberias/:id) y flecha; elegir
// es la acción principal y registrar otra barbería es secundaria.
import { useQueries } from '@tanstack/react-query';
import { Check, Store } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { claveBarberia, obtenerBarberia } from '@/api/barberias';
import { ListaBarberiasCerradas } from '@/componentes/barberias-cerradas';
import { FilaOpcion } from '@/componentes/fila-opcion';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';

export function ElegirBarberia() {
  const { perfil } = useSesion();
  const { propias, membresia, elegir } = useBarberiaActiva();
  const navegar = useNavigate();
  const cerradas = perfil?.barberiasCerradas ?? [];

  // Deduplica IDs para evitar claves duplicadas en TanStack Query.
  const idsUnicos = Array.from(new Set(propias.map((propia) => propia.barberia.id)));
  const consultas = useQueries({
    queries: idsUnicos.map((barberiaId) => ({
      queryKey: claveBarberia(barberiaId),
      queryFn: ({ signal }: { signal: AbortSignal }) => obtenerBarberia(barberiaId, signal),
      staleTime: 60_000,
      retry: false,
    })),
  });

  const direccionPorId = new Map<string, string>();
  idsUnicos.forEach((barberiaId, indice) => {
    const direccion = consultas[indice]?.data?.direccion;
    if (direccion) direccionPorId.set(barberiaId, direccion);
  });

  return (
    <MarcoAcceso titulo={textos.elegirBarberia.titulo} subtitulo={textos.elegirBarberia.subtitulo}>
      <ul className="overflow-hidden rounded-tarjeta border border-borde bg-superficie">
        {propias.map((propia, indice) => {
          const actual = propia.id === membresia?.id;
          const direccion = direccionPorId.get(propia.barberia.id);
          return (
            <li key={propia.id}>
              <FilaOpcion
                primera={indice === 0}
                icono={Store}
                etiqueta={propia.barberia.nombre}
                descripcion={direccion}
                ariaCurrent={actual ? 'true' : undefined}
                derecha={
                  actual ? (
                    <Check
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className="size-4 shrink-0 text-primario"
                    />
                  ) : undefined
                }
                alPresionar={() => {
                  elegir(propia.id);
                  void navegar('/');
                }}
              />
            </li>
          );
        })}
      </ul>
      <Button asChild variant="outline" className="mt-4 w-full">
        <Link to="/registrar-barberia">{textos.elegirBarberia.otra}</Link>
      </Button>
      <ListaBarberiasCerradas barberias={cerradas} className="mt-4" />
    </MarcoAcceso>
  );
}
