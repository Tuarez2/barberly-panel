// /registrar-barberia (HU-AUT-03, AUT-10, D-13, E4D.BR D-150, E4D.BS D-151 T10.342): marco
// dividido con los 4 pasos y el segundo marcado. Orden: nombre, dirección, ubicación en el mapa
// (opcional), WhatsApp o teléfono (+ casilla personal / celular personal si el usuario no tiene
// teléfono), "¿Tú también atiendes clientes?". Al crearla entra a /configurar. Un doble clic nunca
// puede crear dos barberías.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { z } from 'zod';

import { registrarBarberia } from '@/api/barberias';
import {
  esquemaRegistroBarberia,
  limpiarCelular,
  type EntradaRegistroBarberia,
} from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { PasosRegistro } from '@/componentes/pasos-registro';
import { SelectorUbicacion, type Ubicacion } from '@/componentes/selector-ubicacion';
import { Button } from '@/componentes/ui/button';
import { Casilla } from '@/componentes/ui/casilla';
import { Form, FormField, FormItem, FormMessage } from '@/componentes/ui/form';
import { useSesion } from '@/sesion/proveedor-sesion';
import { limpiarOrigenRegistro } from '@/sesion/verificacion-correo';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { esquemaCelular } from '@/utilidades/telefono';

const esquemaFormularioRegistroBarberia = z.object({
  nombre: esquemaRegistroBarberia.shape.nombre,
  direccion: esquemaRegistroBarberia.shape.direccion,
  telefono: esquemaRegistroBarberia.shape.telefono,
  tambienAtiende: z.boolean({ error: textos.registrarBarberia.tambienAtiendeRequerido }),
  celularPersonal: z.string().optional(),
});

type Entrada = z.input<typeof esquemaFormularioRegistroBarberia>;
type Salida = z.output<typeof esquemaFormularioRegistroBarberia>;

const CAMPOS = ['nombre', 'direccion', 'telefono', 'tambienAtiende', 'celularPersonal'] as const;
const validadorCelular = esquemaCelular(textos.registrarBarberia.celularPersonalRequerido);

function pareceNoCelular(valor: string): boolean {
  const limpio = valor.replace(/[\s\-().]/g, '');
  if (limpio.length < 2) return false;
  if (
    limpio.startsWith('09') ||
    limpio.startsWith('+5939') ||
    limpio.startsWith('+59309') ||
    limpio.startsWith('5939') ||
    limpio.startsWith('59309') ||
    limpio.startsWith('005939') ||
    limpio.startsWith('0059309') ||
    (limpio.startsWith('9') && limpio.length <= 9)
  ) {
    return false;
  }
  return true;
}

export function RegistrarBarberia() {
  const { perfil, guardarMembresia, recargarPerfil } = useSesion();
  const navegar = useNavigate();
  const sinTelefonoUsuario = !perfil?.telefono;
  const [ubicacion, setUbicacion] = useState<Ubicacion | null>(null);
  const [mismoCelularPersonal, setMismoCelularPersonal] = useState(true);
  const [pedirCelularForzado, setPedirCelularForzado] = useState(false);
  // Bloqueo síncrono contra doble clic antes de que React pinte mutacion.isPending.
  const enviandoRef = useRef(false);

  useEffect(() => {
    limpiarOrigenRegistro();
  }, []);

  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormularioRegistroBarberia),
    defaultValues: {
      nombre: '',
      direccion: '',
      telefono: '',
      tambienAtiende: undefined as unknown as boolean,
      celularPersonal: '',
    },
  });

  const telefonoActual = useWatch({ control: formulario.control, name: 'telefono' }) ?? '';
  const telefonoNoEsCelular = pareceNoCelular(telefonoActual);
  const mostrarCampoCelularPersonal =
    sinTelefonoUsuario && (!mismoCelularPersonal || telefonoNoEsCelular || pedirCelularForzado);

  // Membresia nueva ya creada que aun no aparece en GET /usuarios/yo: no se vuelve a enviar el
  // formulario (crearia otra barberia); solo se reintenta recargar el perfil.
  const [sinConfirmar, setSinConfirmar] = useState<string | null>(null);

  const abrir = async (membresiaId: string) => {
    const perfilActualizado = await recargarPerfil().catch(() => null);
    if (perfilActualizado?.membresias.some((membresia) => membresia.id === membresiaId)) {
      setSinConfirmar(null);
      await navegar('/configurar', { replace: true });
      return;
    }
    setSinConfirmar(membresiaId);
  };

  const mutacion = useMutation({
    mutationFn: (entrada: EntradaRegistroBarberia) => registrarBarberia(entrada),
    // AUT-09: el id viene en la respuesta 201 y se guarda antes de recargar el perfil.
    onSuccess: async (barberia) => {
      guardarMembresia(barberia.membresia.id);
      await abrir(barberia.membresia.id);
    },
    onError: (error) => {
      enviandoRef.current = false;
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        if (campo === 'telefonoPropietario') {
          setPedirCelularForzado(true);
          formulario.setError('celularPersonal', { message: mensaje });
          continue;
        }
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  const enviar = (datos: Salida) => {
    if (enviandoRef.current || mutacion.isPending) return;

    let telefonoPropietario: string | undefined;
    if (sinTelefonoUsuario) {
      if (mismoCelularPersonal && !telefonoNoEsCelular) {
        const intentoDesdeBarberia = validadorCelular.safeParse(datos.telefono);
        if (intentoDesdeBarberia.success) {
          telefonoPropietario = intentoDesdeBarberia.data;
        } else {
          // El teléfono de la barbería no es celular ecuatoriano: pedir "Tu celular".
          setPedirCelularForzado(true);
          const intentoPersonal = validadorCelular.safeParse(datos.celularPersonal ?? '');
          if (!intentoPersonal.success) {
            formulario.setError('celularPersonal', {
              message:
                intentoPersonal.error.issues[0]?.message ??
                textos.registrarBarberia.celularPersonalRequerido,
            });
            return;
          }
          telefonoPropietario = intentoPersonal.data;
        }
      } else {
        const intentoPersonal = validadorCelular.safeParse(datos.celularPersonal ?? '');
        if (!intentoPersonal.success) {
          formulario.setError('celularPersonal', {
            message:
              intentoPersonal.error.issues[0]?.message ??
              textos.registrarBarberia.celularPersonalRequerido,
          });
          return;
        }
        telefonoPropietario = intentoPersonal.data;
      }
    }

    enviandoRef.current = true;
    const carga: EntradaRegistroBarberia = {
      nombre: datos.nombre,
      direccion: datos.direccion,
      telefono: datos.telefono,
      tambienAtiende: datos.tambienAtiende,
      ...(ubicacion ? { latitud: ubicacion.latitud, longitud: ubicacion.longitud } : {}),
      ...(telefonoPropietario ? { telefonoPropietario } : {}),
    };
    mutacion.mutate(carga);
  };

  const t = textos.registrarBarberia;
  const [reintentando, setReintentando] = useState(false);

  if (sinConfirmar) {
    return (
      <MarcoAcceso
        titulo={t.titulo}
        dividido
        contexto={textos.marca.accesoPanel}
        contenidoPortada={<PasosRegistro variante="portada" pasoActual={2} />}
        contenidoBajoFormulario={<PasosRegistro variante="bajo-formulario" pasoActual={2} />}
      >
        <div className="grid gap-4">
          <AvisoError mensaje={t.sinConfirmar} />
          <Button
            type="button"
            disabled={reintentando}
            aria-busy={reintentando}
            onClick={() => {
              setReintentando(true);
              void abrir(sinConfirmar).finally(() => setReintentando(false));
            }}
          >
            {t.reintentar}
          </Button>
        </div>
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso
      titulo={t.titulo}
      subtitulo={t.subtitulo}
      dividido
      contexto={textos.marca.accesoPanel}
      contenidoPortada={<PasosRegistro variante="portada" pasoActual={2} />}
      contenidoBajoFormulario={<PasosRegistro variante="bajo-formulario" pasoActual={2} />}
    >
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(evento) => void formulario.handleSubmit(enviar)(evento)}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}

          <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />

          <CampoTexto
            control={formulario.control}
            nombre="direccion"
            etiqueta={t.direccion}
            autoComplete="street-address"
          />

          <SelectorUbicacion
            valor={ubicacion}
            alCambiar={setUbicacion}
            ayuda={t.ayudaUbicacion}
            mostrarUbicacionActual
            alturaMapaClase="h-56"
          />

          <div className="grid gap-3">
            <CampoTexto
              control={formulario.control}
              nombre="telefono"
              etiqueta={t.telefono}
              type="tel"
              autoComplete="tel"
              placeholder={t.ejemploTelefono}
              alCambiar={() => {
                if (pedirCelularForzado) setPedirCelularForzado(false);
                formulario.clearErrors('celularPersonal');
              }}
            />

            {sinTelefonoUsuario && !telefonoNoEsCelular ? (
              <label
                htmlFor="mismo-celular-personal"
                className={cn(
                  tipografia.textoChico,
                  'flex cursor-pointer items-center gap-2.5 text-tinta',
                )}
              >
                <Casilla
                  id="mismo-celular-personal"
                  checked={mismoCelularPersonal}
                  disabled={mutacion.isPending}
                  onChange={(evento) => {
                    const marcado = evento.target.checked;
                    setMismoCelularPersonal(marcado);
                    if (marcado) setPedirCelularForzado(false);
                    formulario.clearErrors('celularPersonal');
                  }}
                />
                <span>{t.mismoCelularPersonal}</span>
              </label>
            ) : null}

            {mostrarCampoCelularPersonal ? (
              <CampoTexto
                control={formulario.control}
                nombre="celularPersonal"
                etiqueta={t.celularPersonal}
                ayuda={t.celularPersonalAyuda}
                type="tel"
                autoComplete="tel"
                limpiar={limpiarCelular}
                placeholder={t.ejemploTelefono}
              />
            ) : null}
          </div>

          <FormField
            control={formulario.control}
            name="tambienAtiende"
            render={({ field }) => (
              <FormItem>
                <fieldset className="grid gap-2">
                  <legend className={cn(tipografia.textoChico, 'font-semibold text-tinta')}>
                    {t.tambienAtiende}
                  </legend>
                  <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {t.tambienAtiendeAyuda}
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    {(
                      [
                        { valor: true, etiqueta: t.tambienAtiendeSi },
                        { valor: false, etiqueta: t.tambienAtiendeNo },
                      ] as const
                    ).map(({ valor, etiqueta }) => {
                      const seleccionada = field.value === valor;
                      return (
                        <label
                          key={etiqueta}
                          className={cn(
                            tipografia.textoChico,
                            'flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-chico border px-3 py-2 font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-tinta/25',
                            seleccionada
                              ? 'border-tinta bg-tinta text-fondo'
                              : 'border-borde-secundario bg-fondo text-tinta hover:bg-superficie',
                          )}
                        >
                          <input
                            type="radio"
                            name={field.name}
                            value={valor ? 'si' : 'no'}
                            checked={seleccionada}
                            onChange={() => field.onChange(valor)}
                            onBlur={field.onBlur}
                            className="sr-only"
                          />
                          <span>{etiqueta}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.registrando : t.registrar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link to="/" className="font-semibold text-tinta underline underline-offset-4">
              {t.volver}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
