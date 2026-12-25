// Lista viva de requisitos de contraseña en el panel (D-116, D-147, T10.329), alineada con
// RequisitosClave de la app y esquemaClave del contrato. Visible desde el inicio: cada estado se
// comunica con icono y texto accesible, nunca solo con color.
import { Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const LARGO_MINIMO = 8;
const TIENE_LETRA = /\p{L}/u;
const TIENE_NUMERO = /\d/;

export interface RequisitoClave {
  id: 'minimo' | 'letra' | 'numero';
  texto: string;
  cumplido: boolean;
}

function evaluarRequisitosClave(clave: string): RequisitoClave[] {
  const t = textos.registro.requisitos;
  return [
    { id: 'minimo', texto: t.minimo, cumplido: clave.length >= LARGO_MINIMO },
    { id: 'letra', texto: t.letra, cumplido: TIENE_LETRA.test(clave) },
    { id: 'numero', texto: t.numero, cumplido: TIENE_NUMERO.test(clave) },
  ];
}

function descripcionEstado(requisito: RequisitoClave): string {
  const t = textos.registro.requisitos;
  return requisito.cumplido ? t.cumplido(requisito.texto) : t.pendiente(requisito.texto);
}

interface Props {
  clave: string;
  id?: string;
}

export function RequisitosClave({ clave, id }: Props) {
  const requisitos = useMemo(() => evaluarRequisitosClave(clave), [clave]);
  const anterioresRef = useRef<Record<string, boolean> | null>(null);
  const [anuncio, setAnuncio] = useState('');

  useEffect(() => {
    const previos = anterioresRef.current;
    anterioresRef.current = Object.fromEntries(requisitos.map((r) => [r.id, r.cumplido]));
    if (!previos) return;
    const cambios = requisitos.filter(
      (r) => previos[r.id] !== undefined && previos[r.id] !== r.cumplido,
    );
    if (cambios.length > 0) {
      setAnuncio(cambios.map(descripcionEstado).join('. '));
    }
  }, [requisitos]);

  return (
    <div id={id} className="grid gap-1.5" data-testid="requisitos-clave">
      <ul aria-label={textos.registro.requisitosTitulo} className="grid gap-1.5">
        {requisitos.map((requisito) => (
          <li
            key={requisito.id}
            data-testid={`requisito-clave-${requisito.id}`}
            data-cumplido={requisito.cumplido ? 'true' : 'false'}
            className="flex items-center gap-2"
          >
            <span
              aria-hidden="true"
              className={cn(
                'grid size-4 shrink-0 place-items-center rounded-total transition-colors duration-(--duracion-rapida) ease-(--curva-salida)',
                requisito.cumplido
                  ? 'bg-exito text-fondo'
                  : 'border-[1.5px] border-texto-secundario',
              )}
            >
              {requisito.cumplido ? <Check strokeWidth={2.5} className="size-3" /> : null}
            </span>
            <span
              className={cn(
                tipografia.textoChico,
                requisito.cumplido ? 'font-medium text-exito' : 'text-texto-secundario',
              )}
            >
              <span className="sr-only">
                {requisito.cumplido
                  ? `${textos.registro.requisitos.cumplido(requisito.texto)}`
                  : `${textos.registro.requisitos.pendiente(requisito.texto)}`}
              </span>
              <span aria-hidden="true">{requisito.texto}</span>
            </span>
          </li>
        ))}
      </ul>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {anuncio}
      </span>
    </div>
  );
}
