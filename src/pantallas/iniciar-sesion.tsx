// /iniciar-sesion (HU-AUT-02, AUT-02, D-40, E4B.P T8.67, E4D.BN D-147 T10.328/T10.330; nodo
// 67:172): con correo y contraseña o con Google en Firebase, y canje del ID token. El formulario
// de correo sigue usable mientras la ventana de Google está abierta; cerrar la ventana de cuentas
// no muestra error.
import { Info, Loader2, Lock, Mail } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation } from 'react-router';
import { z } from 'zod';

import { esquemaCorreo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { entrarConCorreo, entrarConGoogle } from '@/firebase/acceso';
import { useAccesoFirebase } from '@/sesion/acceso-firebase';
import { leerEstadoAcceso } from '@/sesion/estado-acceso';
import { useSesion } from '@/sesion/proveedor-sesion';
import { limpiarOrigenRegistro } from '@/sesion/verificacion-correo';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { codigoFirebase, mensajeDeAcceso } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

import { AccesoGoogle } from './acceso-google';

// Al entrar no se piden las reglas de la contraseña: solo que no este vacia.
const esquemaFormulario = z.object({
  correo: esquemaCorreo,
  clave: z.string().min(1, 'Escribe tu contraseña'),
});
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const CREDENCIALES_INCORRECTAS = new Set([
  'auth/invalid-credential',
  'auth/invalid-login-credentials',
  'auth/wrong-password',
  'auth/user-not-found',
]);

const ENLACE = 'font-semibold text-tinta underline underline-offset-4';

export function IniciarSesion() {
  const acceso = useAccesoFirebase();
  const { sesionPerdida, cierrePendiente, consumirSesionPerdida } = useSesion();
  const ubicacion = useLocation();
  const estadoAcceso = leerEstadoAcceso(ubicacion.state);
  const [sesionCerradaDirecta] = useState(() => sesionPerdida !== null);
  const mostrarSesionCerrada = estadoAcceso?.sesionCerrada === true || sesionCerradaDirecta;

  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { correo: '', clave: '' },
  });
  const t = textos.inicioSesion;

  const codigoErrorCorreo = codigoFirebase(acceso.errorCorreoVisible);
  const credencialesIncorrectas =
    codigoErrorCorreo !== null && CREDENCIALES_INCORRECTAS.has(codigoErrorCorreo);

  useEffect(() => {
    limpiarOrigenRegistro();
  }, []);

  useEffect(() => {
    if (sesionPerdida !== null) consumirSesionPerdida();
  }, [sesionPerdida, consumirSesionPerdida]);

  // T10.328: foco inicial en Correo solo con puntero fino (no abrir teclado en teléfono).
  useEffect(() => {
    if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches) {
      formulario.setFocus('correo');
    }
  }, [formulario]);

  // T10.328 (D-117): con credenciales incorrectas conserva correo, vacía contraseña sin error de
  // campo vacío, la enfoca y deja el aviso hasta que la persona vuelva a escribir.
  useEffect(() => {
    if (!credencialesIncorrectas) return;
    formulario.setValue('clave', '', { shouldValidate: false });
    formulario.clearErrors('clave');
    formulario.setFocus('clave');
  }, [acceso.errorCorreoVisible, credencialesIncorrectas, formulario]);

  const alEscribir = () => {
    if (credencialesIncorrectas) acceso.limpiarErrorCorreo();
  };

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
      contenidoPortada={
        <p className={cn(tipografia.tituloGrande, 'max-w-md text-sobre-primario')}>
          {t.frasePortada}
        </p>
      }
    >
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit(({ correo, clave }) =>
            acceso.entrarConCorreo(() => entrarConCorreo(correo, clave)),
          )}
        >
          {acceso.errorVisible ? (
            <AvisoError mensaje={mensajeDeAcceso(acceso.errorVisible)} />
          ) : mostrarSesionCerrada ? (
            <Alert role="status">
              <Info aria-hidden="true" strokeWidth={1.75} />
              <AlertDescription>{t.sesionCerrada}</AlertDescription>
            </Alert>
          ) : null}
          {cierrePendiente ? (
            <Alert role="status">
              <Info aria-hidden="true" strokeWidth={1.75} />
              <AlertDescription>{t.cierrePendiente}</AlertDescription>
            </Alert>
          ) : null}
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
            alCambiar={alEscribir}
          />
          <div className="grid gap-1">
            <CampoTexto
              control={formulario.control}
              nombre="clave"
              etiqueta={t.clave}
              placeholder={t.pistaClave}
              type="password"
              icono={Lock}
              autoComplete="current-password"
              alCambiar={alEscribir}
            />
            <div className="flex justify-end">
              <Link
                to="/recuperar-clave"
                className={cn(tipografia.textoChico, 'inline-flex min-h-11 items-center', ENLACE)}
              >
                {t.olvideClave}
              </Link>
            </div>
          </div>
          <Button
            type="submit"
            className="h-12 w-full disabled:aria-busy:opacity-100"
            disabled={acceso.correoPendiente}
            aria-busy={acceso.correoPendiente}
          >
            {acceso.correoPendiente ? (
              <>
                <Loader2 aria-hidden="true" strokeWidth={2} className="indicador-espera size-4" />
                {t.entrando}
              </>
            ) : (
              t.entrar
            )}
          </Button>
          <AccesoGoogle
            texto={t.google}
            separador={t.separador}
            ocupado={acceso.googleOcupado || acceso.correoPendiente}
            alPulsar={() => acceso.entrarConGoogle(entrarConGoogle)}
          />
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {t.sinCuenta}{' '}
            <Link to="/registro" className={ENLACE}>
              {t.crearCuenta}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
