// Lógica y selector de apariencia (Claro, Oscuro, Sistema) compartidos con el menú de Cuenta (D-155).
import { Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { textos } from '@/textos';

const t = textos.apariencia;
export const CLAVE_TEMA = 'barberly.tema';
export const OPCIONES_TEMA = [
  { modo: 'claro', Icono: Sun },
  { modo: 'oscuro', Icono: Moon },
  { modo: 'sistema', Icono: Monitor },
] as const;
export type Tema = (typeof OPCIONES_TEMA)[number]['modo'];

export function leerTemaActual(): Tema {
  if (typeof document === 'undefined') return 'sistema';
  const inicial = document.documentElement.dataset.tema;
  return inicial === 'claro' || inicial === 'oscuro' ? inicial : 'sistema';
}

export function useTema() {
  const [tema, setTema] = useState<Tema>(leerTemaActual);
  const [anuncio, setAnuncio] = useState('');

  function cambiar(modo: Tema) {
    if (modo === 'sistema') document.documentElement.removeAttribute('data-tema');
    else document.documentElement.setAttribute('data-tema', modo);
    try {
      localStorage.setItem(CLAVE_TEMA, modo);
    } catch {
      // La selección sigue activa durante la sesión.
    }
    setTema(modo);
    setAnuncio(textos.panel.aparienciaAnuncio(t[modo]));
  }

  return { tema, cambiar, anuncio };
}

export function SelectorTema() {
  const { tema, cambiar } = useTema();
  const [abierto, setAbierto] = useState(false);
  const IconoActual = (OPCIONES_TEMA.find((opcion) => opcion.modo === tema) ?? OPCIONES_TEMA[2])
    .Icono;

  return (
    <Popover open={abierto} onOpenChange={setAbierto}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`${t.titulo}, ${t[tema]}`}
          title={t.titulo}
        >
          <IconoActual aria-hidden="true" strokeWidth={1.75} className="size-5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-40 p-1">
        <div role="group" aria-label={t.titulo} className="grid gap-1">
          {OPCIONES_TEMA.map(({ modo, Icono }) => (
            <Button
              key={modo}
              type="button"
              variant={modo === tema ? 'outline' : 'ghost'}
              size="sm"
              className="justify-start"
              aria-pressed={modo === tema}
              onClick={() => {
                cambiar(modo);
                setAbierto(false);
              }}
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
