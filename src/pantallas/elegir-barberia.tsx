// /elegir-barberia (AUT-09; nodo 22:1886): el propietario con varias barberias elige la activa. Solo
// se listan sus membresias PROPIETARIO, por nombre.
import { Check } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';

export function ElegirBarberia() {
  const { propias, membresia, elegir } = useBarberiaActiva();
  const navegar = useNavigate();

  return (
    <MarcoAcceso titulo={textos.elegirBarberia.titulo} subtitulo={textos.elegirBarberia.subtitulo}>
      <ul className="grid gap-2">
        {propias.map((propia) => {
          const actual = propia.id === membresia?.id;
          return (
            <li key={propia.id}>
              <Button
                type="button"
                variant="outline"
                className="w-full justify-between"
                aria-current={actual ? 'true' : undefined}
                onClick={() => {
                  elegir(propia.id);
                  void navegar('/');
                }}
              >
                {propia.barberia.nombre}
                {actual ? <Check aria-hidden="true" strokeWidth={1.75} /> : null}
              </Button>
            </li>
          );
        })}
      </ul>
      <Button asChild variant="default" className="mt-4 w-full">
        <Link to="/registrar-barberia">{textos.elegirBarberia.otra}</Link>
      </Button>
    </MarcoAcceso>
  );
}
