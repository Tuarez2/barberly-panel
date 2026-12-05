// Campo de texto largo con etiqueta, ayuda y error junto al campo (React Hook Form + shadcn/ui form).
import type { ComponentProps } from 'react';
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
import { textos } from '@/textos';
import { Textarea } from '@/componentes/ui/textarea';

// S: valores tras el resolver (Zod puede transformarlos, p. ej. '' → null).
type Props<T extends FieldValues, S extends FieldValues> = {
  control: Control<T, unknown, S>;
  nombre: FieldPath<T>;
  etiqueta: string;
  ayuda?: string;
  // Ayuda en un ícono ⓘ junto a la etiqueta (Principio de UI 2).
  info?: string;
} & Omit<ComponentProps<'textarea'>, 'name' | 'value' | 'onChange' | 'onBlur' | 'ref'>;

export function CampoAreaTexto<T extends FieldValues, S extends FieldValues = T>({
  control,
  nombre,
  etiqueta,
  ayuda,
  info,
  ...propiedades
}: Props<T, S>) {
  return (
    <FormField
      control={control}
      name={nombre}
      render={({ field }) => (
        <FormItem>
          <div className="flex items-center gap-1">
            <FormLabel>{etiqueta}</FormLabel>
            {info ? <AyudaInfo aria-label={textos.ayuda(etiqueta)}>{info}</AyudaInfo> : null}
          </div>
          <FormControl>
            <Textarea
              {...propiedades}
              {...field}
              value={(field.value as string | undefined) ?? ''}
            />
          </FormControl>
          {ayuda ? <FormDescription>{ayuda}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
