// Campo de formulario con etiqueta, ayuda y mensaje de error junto al campo (React Hook Form +
// shadcn/ui form).
import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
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
import { Input } from '@/componentes/ui/input';
import { cn } from '@/utilidades/cn';

// S: valores tras el resolver (Zod puede transformarlos, p. ej. '' → null).
type Props<T extends FieldValues, S extends FieldValues> = {
  control: Control<T, unknown, S>;
  nombre: FieldPath<T>;
  etiqueta: string;
  ayuda?: string;
  // Ayuda en un ícono ⓘ junto a la etiqueta (Principio de UI 2).
  info?: string;
  icono?: LucideIcon;
  prefijo?: string;
  // Limpia lo escrito o pegado antes de guardarlo en el formulario (D-139).
  limpiar?: (valor: string) => string;
  // Se dispara solo cuando la persona escribe o edita el campo, no en setValue programatico.
  alCambiar?: (valor: string) => void;
} & Omit<ComponentProps<'input'>, 'name' | 'value' | 'onChange' | 'onBlur' | 'ref'>;

export function CampoTexto<T extends FieldValues, S extends FieldValues = T>({
  control,
  nombre,
  etiqueta,
  ayuda,
  info,
  icono: Icono,
  prefijo,
  limpiar,
  alCambiar,
  type,
  className,
  ...propiedades
}: Props<T, S>) {
  const [visible, setVisible] = useState(false);
  const clave = type === 'password';
  const IconoClave = visible ? EyeOff : Eye;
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
          <div className="relative min-w-0">
            {Icono ? (
              <Icono
                aria-hidden="true"
                strokeWidth={1.75}
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-texto-secundario"
              />
            ) : null}
            {prefijo ? (
              <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 border-r border-borde pr-2 text-sm tabular-nums text-tinta">
                {prefijo}
              </span>
            ) : null}
            <FormControl>
              <Input
                {...propiedades}
                {...field}
                onChange={(evento) => {
                  const valor = limpiar ? limpiar(evento.target.value) : evento.target.value;
                  field.onChange(limpiar ? valor : evento);
                  alCambiar?.(valor);
                }}
                type={clave && visible ? 'text' : type}
                className={cn(Icono && 'pl-9', prefijo && 'pl-16', clave && 'pr-12', className)}
                value={(field.value as string | undefined) ?? ''}
              />
            </FormControl>
            {clave ? (
              <button
                type="button"
                aria-label={
                  visible
                    ? textos.campos.ocultarClave(etiqueta)
                    : textos.campos.mostrarClave(etiqueta)
                }
                disabled={propiedades.disabled}
                onClick={() => setVisible(!visible)}
                className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-chico text-texto-secundario outline-none hover:text-tinta focus-visible:ring-2 focus-visible:ring-tinta"
              >
                <IconoClave aria-hidden="true" strokeWidth={1.75} className="size-4" />
              </button>
            ) : null}
          </div>
          {ayuda ? <FormDescription>{ayuda}</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
