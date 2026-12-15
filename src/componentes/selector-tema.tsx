import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { textos } from '@/textos';

const t = textos.apariencia;
const CLAVE_TEMA = 'barberly.tema';
const OPCIONES = [
  { modo: 'claro', Icono: Sun },
  { modo: 'oscuro', Icono: Moon },
  { modo: 'sistema', Icono: Monitor },
] as const;
type Tema = (typeof OPCIONES)[number]['modo'];

export function SelectorTema({ compacto }: { compacto: boolean }) {
  const [tema, setTema] = useState<Tema>(() => {
    const inicial = document.documentElement.dataset.tema;
    return inicial === 'claro' || inicial === 'oscuro' ? inicial : 'sistema';
  });
  const [abierto, setAbierto] = useState(false);
  const IconoActual = (OPCIONES.find((opcion) => opcion.modo === tema) ?? OPCIONES[2]).Icono;

  function cambiar(modo: Tema) {
    if (modo === 'sistema') document.documentElement.removeAttribute('data-tema');
    else document.documentElement.setAttribute('data-tema', modo);
    try {
      localStorage.setItem(CLAVE_TEMA, modo);
    } catch {
      // La selección sigue activa durante la sesión.
    }
    setTema(modo);
    setAbierto(false);
  }

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={`${t.titulo}, ${t[tema]}`}>
          <IconoActual aria-hidden="true" strokeWidth={1.75} />
          {compacto ? null : t[tema]}
        </Button>
      </PopoverTrigger>
      <PopoverContent side={compacto ? 'right' : 'top'} align="start" className="w-40 p-1">
        <div role="group" aria-label={t.titulo} className="grid gap-1">
          {OPCIONES.map(({ modo, Icono }) => (
            <Button
              key={modo}
              type="button"
              variant={modo === tema ? 'outline' : 'ghost'}
              size="sm"
              className="justify-start"
              aria-pressed={modo === tema}
              onClick={() => cambiar(modo)}
            >
              <Icono aria-hidden="true" strokeWidth={1.75} />
              {t[modo]}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
