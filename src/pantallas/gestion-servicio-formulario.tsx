// Formulario comun de Agregar servicio (23:2107) y Editar servicio (18:1233) (ADM-02, ADM-14, RN-22,
// D-49): nombre, descripcion, precio, duracion y estilos de corte. Valida con las reglas de POST
// /barberias/:id/servicios antes de enviar; la API valida de nuevo (y la unicidad del nombre).
import { Check } from 'lucide-react';
import { type ReactNode, useState } from 'react';

import { type CodigoEstiloCorte, ESTILOS_CORTE } from '@/api/contrato';
import { sugerirDescripcionServicio } from '@/api/servicios';
import { AyudaInfo } from '@/componentes/ayuda-info';
import { BotonSugerirDescripcion } from '@/componentes/boton-sugerir-descripcion';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoNumero } from '@/componentes/campo-numero';
import { CampoTexto } from '@/componentes/campo-texto';
import { Input } from '@/componentes/ui/input';
import { Switch } from '@/componentes/ui/switch';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/componentes/ui/form';
import {
  DURACION_MAX,
  DURACION_MIN,
  DURACION_PASO,
  normalizarPrecio,
  type FormularioServicioRhf,
  type SalidaFormularioServicio,
} from '@/pantallas/gestion-servicio-esquema';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.formularioServicio;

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
              <legend
                className={cn(
                  tipografia.textoChico,
                  'mb-2 flex items-center gap-1 font-semibold text-tinta',
                )}
              >
                {t.estilos}
                <AyudaInfo aria-label={textos.ayuda(t.estilos)}>{t.ayudaEstilos}</AyudaInfo>
              </legend>
              <div className="flex flex-wrap gap-2">
                {ESTILOS_CORTE.map((estilo) => {
                  const elegido = elegidos.includes(estilo.codigo);
                  return (
                    <span key={estilo.codigo} className="inline-flex items-center">
                      <button
                        type="button"
                        aria-pressed={elegido}
                        onClick={() => alternar(estilo.codigo)}
                        onBlur={field.onBlur}
                        className={cn(
                          tipografia.textoChico,
                          'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-chico border px-3 py-1.5 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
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
                      <AyudaInfo aria-label={textos.ayuda(estilo.nombre)} className="size-9">
                        {estilo.descripcion}
                      </AyudaInfo>
                    </span>
                  );
                })}
              </div>
            </fieldset>
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

interface Props {
  formulario: FormularioServicioRhf;
  // `id` del <form>: el botón Guardar de la cabecera de la página lo envía con `form`.
  id: string;
  etiqueta: string;
  alEnviar: (datos: SalidaFormularioServicio) => void;
  // Barbería activa para "Sugerir descripción" con IA (D-77, I1).
  barberiaId?: string | null;
  // Avisos de error sobre los campos.
  avisos?: ReactNode;
  // D-62: solo en Editar servicio (un servicio nuevo nace incluido).
  mostrarSinAnticipo?: boolean;
}

export function FormularioServicio({
  formulario,
  id,
  etiqueta,
  alEnviar,
  barberiaId,
  avisos,
  mostrarSinAnticipo = false,
}: Props) {
  const [avisoSugerencia, setAvisoSugerencia] = useState<string | null>(null);

  const pedirSugerencia = async (senal: AbortSignal): Promise<string | null> => {
    if (!barberiaId) return null;
    const valores = formulario.getValues();
    const nombre = (valores.nombre ?? '').trim();
    if (nombre.length === 0) {
      setAvisoSugerencia(textos.iaAsistida.faltaNombreServicio);
      return null;
    }
    const precioNormalizado = normalizarPrecio(String(valores.precio ?? '').trim());
    const precioValido =
      /^\d{1,6}\.\d{2}$/.test(precioNormalizado) && Number(precioNormalizado) > 0
        ? precioNormalizado
        : undefined;
    const duracion =
      typeof valores.duracionMinutos === 'number' &&
      Number.isInteger(valores.duracionMinutos) &&
      valores.duracionMinutos >= DURACION_MIN &&
      valores.duracionMinutos <= DURACION_MAX &&
      valores.duracionMinutos % DURACION_PASO === 0
        ? valores.duracionMinutos
        : undefined;
    const { descripcion } = await sugerirDescripcionServicio(
      barberiaId,
      {
        nombre,
        ...(duracion !== undefined ? { duracionMinutos: duracion } : {}),
        ...(precioValido !== undefined ? { precio: precioValido } : {}),
        etiquetasEstilo: valores.etiquetasEstilo ?? [],
      },
      senal,
    );
    return descripcion;
  };
  return (
    <Form {...formulario}>
      <form
        id={id}
        noValidate
        aria-label={etiqueta}
        className="grid gap-4 lg:grid-cols-2"
        onSubmit={(evento) => void formulario.handleSubmit(alEnviar)(evento)}
      >
        {avisos ? <div className="lg:col-span-2">{avisos}</div> : null}
        <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />
        <FormField
          control={formulario.control}
          name="precio"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center gap-1">
                <FormLabel>{t.precio}</FormLabel>
                <AyudaInfo aria-label={textos.ayuda(t.precio)}>{t.ayudaPrecio}</AyudaInfo>
              </div>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="cuerpo pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-texto-secundario"
                >
                  $
                </span>
                <FormControl>
                  <Input
                    {...field}
                    value={(field.value as string | undefined) ?? ''}
                    inputMode="decimal"
                    placeholder={t.ejemploPrecio}
                    className="cifra pl-7"
                    onBlur={() => {
                      field.onBlur();
                      // 25 → 25.00: 2 decimales fijos si es un número válido.
                      const normalizado = normalizarPrecio(String(field.value ?? '').trim());
                      if (/^\d+\.\d{2}$/.test(normalizado) && normalizado !== field.value) {
                        field.onChange(normalizado);
                      }
                    }}
                  />
                </FormControl>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="lg:col-span-2">
          <CampoAreaTexto
            control={formulario.control}
            nombre="descripcion"
            etiqueta={t.descripcion}
            info={t.ayudaDescripcion}
            accion={
              barberiaId ? (
                <BotonSugerirDescripcion
                  alPedir={pedirSugerencia}
                  alSugerir={(descripcion) => {
                    setAvisoSugerencia(null);
                    formulario.setValue('descripcion', descripcion, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  alAviso={setAvisoSugerencia}
                />
              ) : null
            }
            pie={
              avisoSugerencia ? (
                <p role="status" className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {avisoSugerencia}
                </p>
              ) : null
            }
          />
        </div>
        <FormField
          control={formulario.control}
          name="duracionMinutos"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t.duracion}</FormLabel>
              <FormControl>
                <CampoNumero
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  name={field.name}
                  min={DURACION_MIN}
                  max={DURACION_MAX}
                  paso={DURACION_PASO}
                  unidad={t.minutos}
                  etiquetaMenos={t.menosDuracion}
                  etiquetaMas={t.masDuracion}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="lg:col-span-2">
          <CampoEstilos formulario={formulario} />
        </div>
        {mostrarSinAnticipo ? (
          <div className="lg:col-span-2">
            <FormField
              control={formulario.control}
              name="sinAnticipo"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-4 rounded-chico border border-borde bg-fondo/50 p-4">
                  <div className="flex items-center gap-1">
                    <FormLabel>{t.sinAnticipo}</FormLabel>
                    <AyudaInfo aria-label={textos.ayuda(t.sinAnticipo)}>
                      {t.ayudaSinAnticipo}
                    </AyudaInfo>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        ) : null}
      </form>
    </Form>
  );
}
