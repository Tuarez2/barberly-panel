// /registro (HU-AUT-01, AUT-01, D-40, D-53, E4D.BN D-147 T10.329, E4D.BS D-151): crea la cuenta
// en Firebase (o entra con Google) y canjea el ID token. Con correo y contraseña el correo nace sin
// verificar: la API responde CORREO_NO_VERIFICADO y se pasa a "Verifica tu correo". Quien viene de
// aquí sin barbería va directo a /registrar-barberia tras completar nombre/términos si faltan.
import { Loader2, Lock, Mail, User } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { z } from 'zod';

import { esquemaClave, esquemaCorreo, esquemaNombre, NOMBRE_MAXIMO } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { CasillaTerminos } from '@/componentes/casilla-terminos';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { PasosRegistro } from '@/componentes/pasos-registro';
import { RequisitosClave } from '@/componentes/requisitos-clave';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { crearCuenta, entrarConGoogle } from '@/firebase/acceso';
import { useAccesoFirebase } from '@/sesion/acceso-firebase';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeAcceso } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

import { AccesoGoogle } from './acceso-google';

// §11.4, D-53, D-147: usa esquemaClave del contrato sin duplicar la regla; los terminos son
// obligatorios antes de registrar.
const esquemaFormulario = z.object({
  nombre: esquemaNombre,
  correo: esquemaCorreo,
  clave: esquemaClave,
  aceptarTerminos: z.boolean().refine((valor) => valor, textos.terminos.obligatorio),
});
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

function nombreDesdeEstado(estado: unknown): string {
  const nombre = (estado as { nombre?: unknown } | null)?.nombre;
  return typeof nombre === 'string' ? nombre : '';
}

export function Registro() {
  const acceso = useAccesoFirebase();
  const ubicacion = useLocation();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: {
      nombre: nombreDesdeEstado(ubicacion.state),
      correo: '',
      clave: '',
      aceptarTerminos: false,
    },
  });
  const claveActual = useWatch({ control: formulario.control, name: 'clave' }) ?? '';
  const t = textos.registro;

  return (
    <MarcoAcceso
      titulo={
        <>
          {t.tituloPrefijo}
          <span className="italic">{t.tituloCursiva}</span>
        </>
      }
      subtitulo={t.subtitulo}
      dividido
      contexto={textos.marca.accesoPanel}
      contenidoPortada={<PasosRegistro variante="portada" />}
      contenidoBajoFormulario={<PasosRegistro variante="bajo-formulario" />}
    >
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit(({ nombre, correo, clave }) =>
            acceso.entrarConCorreo({
              iniciar: () => crearCuenta(nombre, correo, clave),
              aceptarTerminos: true,
              desdeRegistro: true,
              nombreRegistro: nombre,
            }),
          )}
        >
          {acceso.errorVisible ? (
            <AvisoError mensaje={mensajeDeAcceso(acceso.errorVisible)} />
          ) : null}
          <CampoTexto
            control={formulario.control}
            nombre="nombre"
            etiqueta={t.nombre}
            placeholder={t.pistaNombre}
            icono={User}
            autoComplete="name"
            maxLength={NOMBRE_MAXIMO}
          />
          <CampoTexto
            control={formulario.control}
            nombre="correo"
            etiqueta={t.correo}
            placeholder={t.pistaCorreo}
            type="email"
            icono={Mail}
            autoComplete="email"
            autoCorrect="off"
            spellCheck={false}
          />
          <div className="grid gap-2">
            <CampoTexto
              control={formulario.control}
              nombre="clave"
              etiqueta={t.clave}
              placeholder={t.pistaClave}
              type="password"
              icono={Lock}
              autoComplete="new-password"
            />
            <RequisitosClave clave={claveActual} />
          </div>
          <Controller
            control={formulario.control}
            name="aceptarTerminos"
            render={({ field, fieldState }) => (
              <CasillaTerminos
                marcado={field.value}
                alCambiar={field.onChange}
                error={fieldState.error?.message}
                deshabilitado={acceso.correoPendiente}
              />
            )}
          />
          <Button
            type="submit"
            className="h-12 w-full disabled:aria-busy:opacity-100"
            disabled={acceso.correoPendiente}
            aria-busy={acceso.correoPendiente}
          >
            {acceso.correoPendiente ? (
              <>
                <Loader2 aria-hidden="true" strokeWidth={2} className="indicador-espera size-4" />
                {t.creando}
              </>
            ) : (
              t.crear
            )}
          </Button>
          <AccesoGoogle
            texto={t.google}
            separador={t.separador}
            ocupado={acceso.googleOcupado || acceso.correoPendiente}
            alPulsar={() => acceso.entrarConGoogle(entrarConGoogle, { desdeRegistro: true })}
          />
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {t.notaGoogle}
          </p>
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {t.conCuenta}{' '}
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.iniciarSesion}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
