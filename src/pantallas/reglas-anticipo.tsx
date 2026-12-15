// Bloque de configuracion del anticipo y tarjeta de vista previa "Asi lo vera el cliente"
// (ADM-15, D-61 a D-65, RN-PNL-A, RN-PAG-A; nodo 19:1459).
import { useSuscripcion } from '@/api/suscripcion';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { Lock, Scissors } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';

import {
  ALCANCES_ANTICIPO,
  MINUTOS_PAGO_ANTICIPO,
  TIPOS_ANTICIPO,
  type ServicioGestion,
} from '@/api/contrato';
import { AyudaInfo } from '@/componentes/ayuda-info';
import { CampoNumero } from '@/componentes/campo-numero';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/componentes/ui/form';
import { Input } from '@/componentes/ui/input';
import { Switch } from '@/componentes/ui/switch';
import { normalizarPrecio } from '@/pantallas/gestion-servicio-esquema';
import {
  calcularVistaPreviaAnticipo,
  formatearMoneda,
  PORCENTAJE_MAX,
  PORCENTAJE_MIN,
  type FormularioReglasRhf,
} from '@/pantallas/reglas-esquema';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.reglas;

const ETIQUETAS_TIPO = {
  FIJO: t.tipoFijo,
  PORCENTAJE: t.tipoPorcentaje,
} as const;

const ETIQUETAS_ALCANCE = {
  TODOS: t.alcanceTodos,
  CON_AUSENCIAS: t.alcanceConAusencias,
} as const;

function claseSegmento(activo: boolean): string {
  return cn(
    tipografia.textoChico,
    'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-chico border px-4 py-2 font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
    activo
      ? 'border-tinta bg-tinta text-fondo'
      : 'border-borde bg-superficie text-tinta hover:bg-fondo',
  );
}

interface PropsBloque {
  formulario: FormularioReglasRhf;
  anticipoDisponible: boolean;
  servicios: readonly ServicioGestion[];
}

export function BloqueAnticipo({ formulario, anticipoDisponible, servicios }: PropsBloque) {
  const navegar = useNavigate();
  const plan = useSuscripcion(useBarberiaActiva().barberiaId);
  const alcance = useWatch({ control: formulario.control, name: 'alcanceAnticipo' });
  const tipoAnticipo = useWatch({ control: formulario.control, name: 'tipoAnticipo' });

  return (
    <Card>
      <CardHeader>
        <CardTitle className={cn(tipografia.titulo, 'text-tinta')}>{t.seccionAnticipo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6">
        {/* Interruptor visible pero bloqueado mientras no haya pasarela configurada (RN-PNL-A, D-65). */}
        <FormField
          control={formulario.control}
          name="anticipoActivo"
          render={({ field }) => (
            <FormItem className="grid gap-2 rounded-chico border border-borde bg-fondo/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <FormLabel>{t.pedirAnticipo}</FormLabel>
                  {!anticipoDisponible ? (
                    <Badge variant="acento">
                      <Lock aria-hidden="true" strokeWidth={1.75} />
                      {t.insigniaBloqueado}
                    </Badge>
                  ) : null}
                  <AyudaInfo aria-label={textos.ayuda(t.pedirAnticipo)}>
                    {anticipoDisponible ? t.ayudaAnticipo : t.ayudaAnticipoBloqueado}
                  </AyudaInfo>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    disabled={!anticipoDisponible}
                    aria-describedby={!anticipoDisponible ? 'aviso-anticipo-bloqueado' : undefined}
                  />
                </FormControl>
              </div>
              {!anticipoDisponible ? (
                <p
                  id="aviso-anticipo-bloqueado"
                  className={cn(tipografia.textoChico, 'text-texto-secundario')}
                >
                  {t.mensajeBloqueado}
                </p>
              ) : null}
              <FormMessage />
            </FormItem>
          )}
        />

        {plan.data?.plan === 'BASICO' && alcance === 'CON_AUSENCIAS' ? (
          <div role="status" className="grid gap-2 rounded-lg border border-acento p-4">
            <p>{textos.suscripcion.avisoAlcance}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  formulario.setValue('alcanceAnticipo', 'TODOS', { shouldDirty: true })
                }
              >
                {textos.suscripcion.elegirTodos}
              </Button>
              <Link className="underline" to="/suscripcion">
                {textos.suscripcion.verSuscripcion}
              </Link>
            </div>
          </div>
        ) : null}
        {/* Tipo de anticipo: FIJO o PORCENTAJE (D-61). */}
        <FormField
          control={formulario.control}
          name="tipoAnticipo"
          render={({ field }) => (
            <FormItem>
              <fieldset className="grid gap-2">
                <legend className={cn(tipografia.textoChico, 'mb-2 font-semibold text-tinta')}>
                  {t.tipoAnticipo}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {TIPOS_ANTICIPO.map((tipo) => (
                    <button
                      key={tipo}
                      type="button"
                      aria-pressed={field.value === tipo}
                      onClick={() => field.onChange(tipo)}
                      onBlur={field.onBlur}
                      className={claseSegmento(field.value === tipo)}
                    >
                      {ETIQUETAS_TIPO[tipo]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Monto fijo o porcentaje segun el tipo elegido. */}
        {tipoAnticipo === 'FIJO' ? (
          <FormField
            control={formulario.control}
            name="montoAnticipo"
            render={({ field }) => (
              <FormItem className="max-w-xs">
                <div className="flex items-center gap-1">
                  <FormLabel>{t.montoFijo}</FormLabel>
                  <AyudaInfo aria-label={textos.ayuda(t.montoFijo)}>{t.ayudaMontoFijo}</AyudaInfo>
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
                      value={field.value ?? ''}
                      inputMode="decimal"
                      placeholder={t.ejemploMonto}
                      className="cifra pl-7"
                      onBlur={() => {
                        field.onBlur();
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
        ) : (
          <FormField
            control={formulario.control}
            name="porcentajeAnticipo"
            render={({ field }) => (
              <FormItem>
                <div className="flex items-center gap-1">
                  <FormLabel>{t.porcentaje}</FormLabel>
                  <AyudaInfo aria-label={textos.ayuda(t.porcentaje)}>{t.ayudaPorcentaje}</AyudaInfo>
                </div>
                <FormControl>
                  <CampoNumero
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    name={field.name}
                    min={PORCENTAJE_MIN}
                    max={PORCENTAJE_MAX}
                    paso={1}
                    unidad={t.unidadPorcentaje}
                    etiquetaMenos={t.menosPorcentaje}
                    etiquetaMas={t.masPorcentaje}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {/* Plazo para pagar: 15, 30 o 60 min (D-63). */}
        <FormField
          control={formulario.control}
          name="minutosPagoAnticipo"
          render={({ field }) => (
            <FormItem>
              <fieldset className="grid gap-2">
                <legend
                  className={cn(
                    tipografia.textoChico,
                    'mb-2 flex items-center gap-1 font-semibold text-tinta',
                  )}
                >
                  {t.plazoPago}
                  <AyudaInfo aria-label={textos.ayuda(t.plazoPago)}>{t.ayudaPlazoPago}</AyudaInfo>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {MINUTOS_PAGO_ANTICIPO.map((minutos) => (
                    <button
                      key={minutos}
                      type="button"
                      aria-pressed={field.value === minutos}
                      onClick={() => field.onChange(minutos)}
                      onBlur={field.onBlur}
                      className={claseSegmento(field.value === minutos)}
                    >
                      {t.minutosCorto(minutos)}
                    </button>
                  ))}
                </div>
              </fieldset>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Alcance: TODOS o CON_AUSENCIAS (D-65). */}
        <FormField
          control={formulario.control}
          name="alcanceAnticipo"
          render={({ field }) => (
            <FormItem>
              <fieldset className="grid gap-2">
                <legend
                  className={cn(
                    tipografia.textoChico,
                    'mb-2 flex items-center gap-1 font-semibold text-tinta',
                  )}
                >
                  {t.alcance}
                  <AyudaInfo aria-label={textos.ayuda(t.alcance)}>{t.ayudaAlcance}</AyudaInfo>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {ALCANCES_ANTICIPO.map((alcance) => (
                    <button
                      key={alcance}
                      type="button"
                      aria-pressed={field.value === alcance}
                      onClick={() => field.onChange(alcance)}
                      onBlur={field.onBlur}
                      className={claseSegmento(field.value === alcance)}
                    >
                      {ETIQUETAS_ALCANCE[alcance]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Servicios excluidos del anticipo con casillas accesibles (D-62). */}
        <FormField
          control={formulario.control}
          name="serviciosSinAnticipo"
          render={({ field }) => {
            const excluidos = field.value ?? [];
            const alternar = (servicioId: string, marcado: boolean) => {
              const siguiente = marcado
                ? excluidos.includes(servicioId)
                  ? excluidos
                  : [...excluidos, servicioId]
                : excluidos.filter((id) => id !== servicioId);
              field.onChange(siguiente);
            };

            return (
              <FormItem>
                <fieldset className="grid gap-2">
                  <legend
                    className={cn(
                      tipografia.textoChico,
                      'mb-2 flex items-center gap-1 font-semibold text-tinta',
                    )}
                  >
                    {t.serviciosExcluidos}
                    <AyudaInfo aria-label={textos.ayuda(t.serviciosExcluidos)}>
                      {t.ayudaServiciosExcluidos}
                    </AyudaInfo>
                  </legend>
                  {servicios.length === 0 ? (
                    <EstadoVacio
                      icono={Scissors}
                      texto={t.sinServicios}
                      textoAccion={t.agregarServicio}
                      alAccion={() => void navegar('/servicios/nuevo')}
                      className="py-6"
                    />
                  ) : (
                    <ul className="grid gap-2">
                      {servicios.map((servicio) => {
                        const excluido = excluidos.includes(servicio.id);
                        return (
                          <li key={servicio.id}>
                            <label
                              className={cn(
                                'flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-chico border px-3 py-2 transition-colors focus-within:ring-3 focus-within:ring-ring/40',
                                excluido
                                  ? 'border-tinta/40 bg-fondo'
                                  : 'border-borde bg-superficie hover:bg-fondo/60',
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={excluido}
                                  onChange={(e) => alternar(servicio.id, e.target.checked)}
                                  onBlur={field.onBlur}
                                  className="size-4 shrink-0 cursor-pointer accent-primario"
                                />
                                <span className={cn(tipografia.cuerpo, 'truncate text-tinta')}>
                                  {servicio.nombre}
                                </span>
                                {!servicio.activo ? (
                                  <Badge variant="neutra">{t.servicioInactivo}</Badge>
                                ) : null}
                              </span>
                              <span
                                className={cn(
                                  tipografia.cifra,
                                  'shrink-0 text-sm text-texto-secundario',
                                )}
                              >
                                {formatearMoneda(servicio.precio)}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </fieldset>
                <FormMessage />
              </FormItem>
            );
          }}
        />
      </CardContent>
    </Card>
  );
}

interface PropsVistaPrevia {
  formulario: FormularioReglasRhf;
  servicios: readonly ServicioGestion[];
}

export function TarjetaVistaPreviaAnticipo({ formulario, servicios }: PropsVistaPrevia) {
  const tipoAnticipo = useWatch({ control: formulario.control, name: 'tipoAnticipo' });
  const montoAnticipo = useWatch({ control: formulario.control, name: 'montoAnticipo' }) ?? '';
  const porcentajeAnticipo = useWatch({
    control: formulario.control,
    name: 'porcentajeAnticipo',
  });
  const minutosPagoAnticipo = useWatch({
    control: formulario.control,
    name: 'minutosPagoAnticipo',
  });
  const serviciosSinAnticipo =
    useWatch({ control: formulario.control, name: 'serviciosSinAnticipo' }) ?? [];

  const vistaPrevia = calcularVistaPreviaAnticipo(
    servicios,
    { tipoAnticipo, montoAnticipo, porcentajeAnticipo },
    serviciosSinAnticipo,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className={cn(tipografia.titulo, 'text-tinta')}>{t.vistaPreviaTitulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {vistaPrevia.estado === 'sin-servicios' ? (
          <div className="grid gap-3">
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.sinServiciosActivos}
            </p>
            <Button asChild variant="outline" className="w-fit">
              <Link to="/servicios/nuevo">{t.agregarServicio}</Link>
            </Button>
          </div>
        ) : vistaPrevia.estado === 'incompleto' ? (
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {t.configuracionIncompleta}
          </p>
        ) : (
          <div className="grid gap-3">
            {vistaPrevia.valorReferencia ? (
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.ejemploPorDefecto(vistaPrevia.valorReferencia)}
              </p>
            ) : null}
            <ul className="grid gap-3" aria-live="polite">
              {vistaPrevia.ejemplos.map((ejemplo) => (
                <li
                  key={ejemplo.servicioId}
                  className="grid gap-1 rounded-chico border border-borde bg-fondo/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {ejemplo.etiqueta}
                    </span>
                    {ejemplo.excluido ? <Badge variant="neutra">{t.excluidoInsignia}</Badge> : null}
                  </div>
                  <p className={cn(tipografia.cuerpo, 'font-medium text-tinta tabular-nums')}>
                    {t.ejemploAnticipo(
                      ejemplo.nombre,
                      formatearMoneda(ejemplo.precio),
                      formatearMoneda(ejemplo.anticipo),
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {t.detallePlazo(minutosPagoAnticipo)}
        </p>
        <p className={cn(tipografia.textoChico, 'text-acento-texto')}>{t.modoPrueba}</p>
      </CardContent>
    </Card>
  );
}
