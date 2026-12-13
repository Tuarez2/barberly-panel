// Campo de texto largo con etiqueta, ayuda y error junto al campo (React Hook Form + shadcn/ui form).
// Soporta autoAjustar (T8.64) para crecer según el contenido sin recortarlo.
import { type ComponentProps, type ReactNode, useEffect, useRef } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { AyudaInfo } from '@/componentes/ayuda-info';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import { Textarea } from '@/componentes/ui/textarea';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

// S: valores tras el resolver (Zod puede transformarlos, p. ej. '' → null).
type Props<T extends FieldValues, S extends FieldValues> = {
  control: Control<T, unknown, S>;
  nombre: FieldPath<T>;
  etiqueta: string;
  ayuda?: string;
  // Ayuda en un ícono ⓘ junto a la etiqueta (Principio de UI 2).
  info?: string;
  // Acción opcional alineada a la derecha de la etiqueta (p. ej. "Sugerir descripción", D-77).
  accion?: ReactNode;
  // Aviso auxiliar opcional debajo del campo (no bloqueante).
  pie?: ReactNode;
  // Ajusta la altura del textarea automáticamente al contenido (E4B.P T8.64).
  autoAjustar?: boolean;
} & Omit<ComponentProps<'textarea'>, 'name' | 'value' | 'onChange' | 'onBlur' | 'ref'>;

function TextareaAutoajustable({
  autoAjustar,
  className,
  valor,
  refCampo,
  ...resto
}: Omit<ComponentProps<'textarea'>, 'value' | 'ref'> & {
  autoAjustar: boolean;
  valor: string;
  refCampo: (instancia: HTMLTextAreaElement | null) => void;
}) {
  const refLocal = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!autoAjustar) return;
    const el = refLocal.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [autoAjustar, valor]);

  return (
    <Textarea
      {...resto}
      value={valor}
      className={cn(autoAjustar && 'resize-none overflow-hidden', className)}
      ref={(nodo) => {
        refLocal.current = nodo;
        refCampo(nodo);
      }}
    />
  );
}

export function CampoAreaTexto<T extends FieldValues, S extends FieldValues = T>({
  control,
  nombre,
  etiqueta,
  ayuda,
  info,
  accion,
  pie,
  autoAjustar = false,
  className,
  ...propiedades
}: Props<T, S>) {
  return (
    <FormField
      control={control}
      name={nombre}
      render={({ field }) => {
        const valor = (field.value as string | undefined) ?? '';
        return (
          <FormItem>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <FormLabel>{etiqueta}</FormLabel>
                {info ? <AyudaInfo aria-label={textos.ayuda(etiqueta)}>{info}</AyudaInfo> : null}
              </div>
              {accion}
            </div>
            <FormControl>
              <TextareaAutoajustable
                {...propiedades}
                name={field.name}
                onChange={field.onChange}
                onBlur={field.onBlur}
                valor={valor}
                refCampo={field.ref}
                autoAjustar={autoAjustar}
                className={className}
              />
            </FormControl>
            {ayuda ? <FormDescription>{ayuda}</FormDescription> : null}
            {pie}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}
