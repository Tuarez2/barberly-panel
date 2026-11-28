// Campo de texto largo con etiqueta, ayuda y error junto al campo (React Hook Form + shadcn/ui form).
import type { ComponentProps } from 'react';
import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import { Textarea } from '@/componentes/ui/textarea';

// S: valores tras el resolver (Zod puede transformarlos, p. ej. '' → null).
type Props<T extends FieldValues, S extends FieldValues> = {
  control: Control<T, unknown, S>;
  nombre: FieldPath<T>;
  etiqueta: string;
  ayuda?: string;
} & Omit<ComponentProps<'textarea'>, 'name' | 'value' | 'onChange' | 'onBlur' | 'ref'>;

export function CampoAreaTexto<T extends FieldValues, S extends FieldValues = T>({
  control,
  nombre,
  etiqueta,
  ayuda,
  ...propiedades
}: Props<T, S>) {
  return (
    <FormField
      control={control}
      name={nombre}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{etiqueta}</FormLabel>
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
