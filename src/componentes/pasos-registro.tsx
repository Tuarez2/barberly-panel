// Lista de los cuatro pasos del alta del propietario (D-147 T10.329, D-151 T10.341 y T10.342).
// Compartida entre /registro, /verificar-correo y /registrar-barberia; en /registrar-barberia marca
// el segundo paso como activo y el primero como hecho.
import { Check } from 'lucide-react';

import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface Props {
  variante: 'portada' | 'bajo-formulario';
  pasoActual?: 1 | 2 | 3 | 4;
}

export function PasosRegistro({ variante, pasoActual }: Props) {
  const t = textos.registro;
  const sobreFoto = variante === 'portada';

  return (
    <section
      className={cn(
        'grid gap-4',
        sobreFoto
          ? 'max-w-md text-sobre-primario'
          : 'rounded-tarjeta border border-borde bg-superficie p-5 text-tinta',
      )}
    >
      <h2 className={cn(sobreFoto ? tipografia.titulo : tipografia.subtitulo)}>
        {t.portadaTitulo}
      </h2>
      <ol className="grid gap-2.5">
        {t.portadaPasos.map((paso, indice) => {
          const numero = indice + 1;
          const completado = pasoActual !== undefined && numero < pasoActual;
          const activo = pasoActual !== undefined && numero === pasoActual;

          return (
            <li
              key={paso}
              aria-current={activo ? 'step' : undefined}
              className="flex items-start gap-3"
            >
              <span
                aria-hidden="true"
                className={cn(
                  tipografia.textoChico,
                  'grid size-6 shrink-0 place-items-center rounded-total border font-semibold tabular-nums',
                  activo
                    ? sobreFoto
                      ? 'border-sobre-primario bg-sobre-primario text-tinta'
                      : 'border-tinta bg-tinta text-fondo'
                    : completado
                      ? sobreFoto
                        ? 'border-sobre-primario/75 bg-sobre-primario/20 text-sobre-primario'
                        : 'border-exito bg-superficie text-exito'
                      : sobreFoto
                        ? 'border-sobre-primario/45 bg-velo/40 text-sobre-primario'
                        : 'border-borde-secundario text-tinta',
                )}
              >
                {completado ? <Check strokeWidth={2.25} className="size-3.5" /> : numero}
              </span>
              <span
                className={cn(
                  sobreFoto ? tipografia.cuerpo : tipografia.textoChico,
                  activo && 'font-semibold',
                  sobreFoto
                    ? completado
                      ? 'text-sobre-primario/80'
                      : 'text-sobre-primario'
                    : completado
                      ? 'text-texto-secundario'
                      : 'text-tinta',
                )}
              >
                {paso}
              </span>
            </li>
          );
        })}
      </ol>
      <p
        className={cn(
          tipografia.textoChico,
          'font-semibold',
          sobreFoto ? 'text-sobre-primario/95' : 'text-texto-secundario',
        )}
      >
        {t.portadaPro}
      </p>
    </section>
  );
}
