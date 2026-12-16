import type { Control, FieldPath, FieldValues } from 'react-hook-form';

import { REDES_SOCIALES, URL_RED_SOCIAL_MAXIMO } from '@/api/contrato';
import { CampoTexto } from '@/componentes/campo-texto';
import { iconosRedesSociales } from '@/componentes/iconos-redes-sociales';

export function CamposRedesSociales<T extends FieldValues, S extends FieldValues>({
  control,
}: {
  control: Control<T, unknown, S>;
}) {
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
      {REDES_SOCIALES.map((red) => (
        <CampoTexto
          key={red.id}
          nombre={`redesSociales.${red.id}` as FieldPath<T>}
          control={control}
          etiqueta={red.nombre}
          icono={iconosRedesSociales[red.id]}
          placeholder={red.ejemplo}
          type="url"
          maxLength={URL_RED_SOCIAL_MAXIMO}
          autoCapitalize="none"
          spellCheck={false}
        />
      ))}
    </div>
  );
}
