// Formulario comun de Agregar servicio (23:2107) y Editar servicio (18:1233) (ADM-02, ADM-14, RN-22,
// D-49): nombre, descripcion, precio, duracion y estilos de corte. Valida con las reglas de POST
// /barberias/:id/servicios antes de enviar; la API valida de nuevo (y la unicidad del nombre).
import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { type CodigoEstiloCorte, ESTILOS_CORTE } from '@/api/contrato';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoTexto } from '@/componentes/campo-texto';
import { Button } from '@/componentes/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import {
  DURACIONES,
  type FormularioServicioRhf,
  type SalidaFormularioServicio,
} from '@/pantallas/gestion-servicio-esquema';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.formularioServicio;
const claseSeleccion =
  'cuerpo h-11 w-full min-w-0 cursor-pointer rounded-chico border border-borde bg-superficie px-3 py-2 text-tinta transition-colors outline-none focus-visible:border-primario focus-visible:ring-[3px] focus-visible:ring-ring/30 aria-invalid:border-error aria-invalid:ring-error/20';

function CampoEstilos({ formulario }: { formulario: FormularioServicioRhf }) {
  return (
    <FormField
      control={formulario.control}
      name="etiquetasEstilo"
      render={({ field }) => {
        const elegidos: readonly CodigoEstiloCorte[] = field.value ?? [];
        // Se guardan en el orden de ESTILOS_CORTE, sin repetir.
        const alternar = (codigo: CodigoEstiloCorte) =>
          field.onChange(
            ESTILOS_CORTE.map((estilo) => estilo.codigo).filter((otro) =>
              otro === codigo ? !elegidos.includes(codigo) : elegidos.includes(otro),
            ),
          );
        return (
          <FormItem>
            <fieldset className="grid gap-2">
              <legend className={cn(tipografia.textoChico, 'mb-2 font-semibold text-tinta')}>
                {t.estilos}
              </legend>
              <div className="flex flex-wrap gap-2">
                {ESTILOS_CORTE.map((estilo) => {
                  const elegido = elegidos.includes(estilo.codigo);
                  return (
                    <button
                      key={estilo.codigo}
                      type="button"
                      aria-pressed={elegido}
                      title={estilo.descripcion}
                      onClick={() => alternar(estilo.codigo)}
                      onBlur={field.onBlur}
                      className={cn(
                        tipografia.textoChico,
                        'inline-flex cursor-pointer items-center gap-1.5 rounded-chico border px-3 py-1.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                        elegido
                          ? 'border-tinta bg-tinta text-fondo'
                          : 'border-borde bg-superficie text-tinta hover:bg-fondo',
                      )}
                    >
                      {elegido ? (
                        <Check aria-hidden="true" strokeWidth={1.75} className="size-4" />
                      ) : null}
                      {estilo.nombre}
                    </button>
                  );
                })}
              </div>
            </fieldset>
            <FormDescription>{t.ayudaEstilos}</FormDescription>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

interface Props {
  formulario: FormularioServicioRhf;
  etiqueta: string;
  alEnviar: (datos: SalidaFormularioServicio) => void;
  ocupado: boolean;
  textoEnviar: string;
  textoEnviando: string;
  // Avisos de exito o error sobre los campos.
  avisos?: ReactNode;
}

export function FormularioServicio({
  formulario,
  etiqueta,
  alEnviar,
  ocupado,
  textoEnviar,
  textoEnviando,
  avisos,
}: Props) {
  return (
    <Form {...formulario}>
      <form
        noValidate
        aria-label={etiqueta}
        className="grid gap-4"
        onSubmit={formulario.handleSubmit(alEnviar)}
      >
        {avisos}
        <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />
        <CampoAreaTexto
          control={formulario.control}
          nombre="descripcion"
          etiqueta={t.descripcion}
          ayuda={t.ayudaDescripcion}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            control={formulario.control}
            nombre="precio"
            etiqueta={t.precio}
            ayuda={t.ayudaPrecio}
            inputMode="decimal"
            placeholder={t.ejemploPrecio}
            className="cifra"
          />
          <FormField
            control={formulario.control}
            name="duracionMinutos"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t.duracion}</FormLabel>
                <FormControl>
                  <select {...field} className={claseSeleccion}>
                    {DURACIONES.map((minutos) => (
                      <option key={minutos} value={String(minutos)}>
                        {t.opcionDuracion(minutos)}
                      </option>
                    ))}
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <CampoEstilos formulario={formulario} />
        <div>
          <Button type="submit" disabled={ocupado} aria-busy={ocupado}>
            {ocupado ? textoEnviando : textoEnviar}
          </Button>
        </div>
      </form>
    </Form>
  );
}
