// /accion-cuenta (AUT-01, AUT-02, AUT-07, D-40, D-81, D-139, D-149): pagina publica para enlaces
// de correo de Firebase Authentication (verifyEmail, resetPassword y verifyAndChangeEmail). Usa
// siempre la configuracion fija del panel (ignora apiKey y continueUrl), no persiste ni registra
// oobCode y limpia la URL al procesar. Al restablecer la contraseña, obtiene un idToken reciente,
// llama a POST /autenticacion/cerrar-sesiones y cierra Firebase sin guardar la contraseña.
import { Lock } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';

import { cerrarTodasSesiones } from '@/api/autenticacion';
import { ErrorApi } from '@/api/cliente';
import { esquemaClave } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import {
  aplicarVerificacionCorreo,
  comprobarCodigoRecuperacion,
  confirmarNuevaClave,
  obtenerIdTokenTrasRestablecer,
} from '@/firebase/acceso';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { codigoFirebase, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.accionCuenta;

const CODIGOS_ENLACE_INVALIDO = new Set(['auth/expired-action-code', 'auth/invalid-action-code']);

const esquemaNuevaClave = z
  .object({
    clave: esquemaClave,
    confirmarClave: z.string({ error: t.confirmarObligatorio }).min(1, t.confirmarObligatorio),
  })
  .refine((datos) => datos.clave === datos.confirmarClave, {
    message: t.clavesNoCoinciden,
    path: ['confirmarClave'],
  });

type EntradaNuevaClave = z.input<typeof esquemaNuevaClave>;
type SalidaNuevaClave = z.output<typeof esquemaNuevaClave>;

type ModoSoportado = 'verifyEmail' | 'resetPassword' | 'verifyAndChangeEmail';

type EstadoAccion =
  | { tipo: 'no-soportado' }
  | { tipo: 'sin-codigo'; modo: ModoSoportado }
  | { tipo: 'cargando'; modo: ModoSoportado }
  | { tipo: 'verificado' }
  | { tipo: 'correo-cambiado' }
  | { tipo: 'formulario-clave'; correo: string }
  | { tipo: 'clave-actualizada' }
  | { tipo: 'clave-cierre-fallido'; idToken: string | null; tokenVencido: boolean }
  | { tipo: 'error'; modo: ModoSoportado; error: unknown; vencidoOUsado: boolean };

// Deduplica la llamada en vuelo ante doble montaje de React StrictMode sin persistir oobCode.
const accionesEnVuelo = new Map<string, Promise<unknown>>();

function ejecutarUnaVez<T>(clave: string, accion: () => Promise<T>): Promise<T> {
  const existente = accionesEnVuelo.get(clave) as Promise<T> | undefined;
  if (existente) return existente;
  const promesa = accion().finally(() => {
    if (accionesEnVuelo.get(clave) === promesa) accionesEnVuelo.delete(clave);
  });
  accionesEnVuelo.set(clave, promesa);
  return promesa;
}

function esModoSoportado(valor: string | null): valor is ModoSoportado {
  return valor === 'verifyEmail' || valor === 'resetPassword' || valor === 'verifyAndChangeEmail';
}

function esErrorEnlaceInvalido(error: unknown): boolean {
  const codigo = codigoFirebase(error);
  return codigo !== null && CODIGOS_ENLACE_INVALIDO.has(codigo);
}

function esReautenticacionVencida(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'REAUTENTICACION_REQUERIDA';
}

function DiagnosticoFirebase({ error }: { error: unknown }) {
  if (!import.meta.env.DEV) return null;
  const codigo = codigoFirebase(error);
  if (!codigo) return null;
  return (
    <p
      data-testid="diagnostico-firebase"
      className={cn(tipografia.textoChico, 'font-mono text-texto-secundario')}
    >
      {t.diagnosticoDev(codigo)}
    </p>
  );
}

const TITULOS: Record<ModoSoportado, string> = {
  verifyEmail: t.tituloVerificacion,
  resetPassword: t.tituloRecuperacion,
  verifyAndChangeEmail: t.tituloCambioCorreo,
};

const COMO_PEDIR: Record<ModoSoportado, string> = {
  verifyEmail: t.comoPedirVerificacion,
  resetPassword: t.comoPedirRecuperacion,
  verifyAndChangeEmail: t.comoPedirCambioCorreo,
};

const EN_CURSO: Record<ModoSoportado, string> = {
  verifyEmail: t.verificando,
  resetPassword: t.comprobando,
  verifyAndChangeEmail: t.cambiandoCorreo,
};

function tituloDe(estado: EstadoAccion): string {
  switch (estado.tipo) {
    case 'no-soportado':
      return t.tituloNoSoportada;
    case 'verificado':
      return t.tituloVerificacion;
    case 'correo-cambiado':
      return t.tituloCambioCorreo;
    case 'formulario-clave':
    case 'clave-actualizada':
    case 'clave-cierre-fallido':
      return t.tituloRecuperacion;
    case 'sin-codigo':
    case 'cargando':
    case 'error':
      return TITULOS[estado.modo];
  }
}

export function AccionCuenta() {
  const [parametros, establecerParametros] = useSearchParams();

  // Captura solo mode y oobCode al montar; ignora apiKey, continueUrl y cualquier otro parametro.
  const [inicial] = useState(() => {
    const modoCrudo = parametros.get('mode');
    const codigoCrudo = (parametros.get('oobCode') ?? '').trim();
    return {
      modo: esModoSoportado(modoCrudo) ? modoCrudo : null,
      codigo: codigoCrudo,
      habiaQuery: parametros.size > 0,
    };
  });

  const [codigoActivo, setCodigoActivo] = useState<string | null>(() =>
    inicial.modo && inicial.codigo ? inicial.codigo : null,
  );
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState<EstadoAccion>(() => {
    if (!inicial.modo) return { tipo: 'no-soportado' };
    if (!inicial.codigo) return { tipo: 'sin-codigo', modo: inicial.modo };
    return { tipo: 'cargando', modo: inicial.modo };
  });

  const formulario = useForm<EntradaNuevaClave, unknown, SalidaNuevaClave>({
    resolver: zodResolver(esquemaNuevaClave),
    defaultValues: { clave: '', confirmarClave: '' },
  });

  const [errorGuardarClave, setErrorGuardarClave] = useState<unknown>(null);

  const reintentarCierre = useMutation({
    mutationFn: (idToken: string) => cerrarTodasSesiones(idToken),
    gcTime: 0,
    onSuccess: () => {
      reintentarCierre.reset();
      setEstado({ tipo: 'clave-actualizada' });
    },
    onError: (error, idToken) => {
      reintentarCierre.reset();
      const tokenVencido = esReautenticacionVencida(error);
      setEstado({
        tipo: 'clave-cierre-fallido',
        idToken: tokenVencido ? null : idToken,
        tokenVencido,
      });
    },
  });

  const guardarClave = useMutation({
    mutationFn: async ({ clave }: SalidaNuevaClave) => {
      if (!codigoActivo) {
        throw Object.assign(new Error('invalid'), { code: 'auth/invalid-action-code' });
      }
      const correo = estado.tipo === 'formulario-clave' ? estado.correo : '';
      await confirmarNuevaClave(codigoActivo, clave);

      // D-149 (T10.334): una vez cambiada la contraseña, entra en Firebase solo para obtener el
      // idToken reciente, revoca todas las sesiones y cierra Firebase. Nunca guarda la contraseña.
      let idToken: string;
      try {
        idToken = await obtenerIdTokenTrasRestablecer({ correo, claveNueva: clave });
      } catch {
        return { cerradas: false as const, idToken: null, tokenVencido: false };
      }

      try {
        await cerrarTodasSesiones(idToken);
        return { cerradas: true as const };
      } catch (error) {
        const tokenVencido = esReautenticacionVencida(error);
        return {
          cerradas: false as const,
          idToken: tokenVencido ? null : idToken,
          tokenVencido,
        };
      }
    },
    gcTime: 0,
    onSuccess: (resultado) => {
      guardarClave.reset();
      setErrorGuardarClave(null);
      setCodigoActivo(null);
      formulario.reset({ clave: '', confirmarClave: '' });
      if (resultado.cerradas) {
        setEstado({ tipo: 'clave-actualizada' });
      } else {
        setEstado({
          tipo: 'clave-cierre-fallido',
          idToken: resultado.idToken,
          tokenVencido: resultado.tokenVencido,
        });
      }
    },
    onError: (error) => {
      guardarClave.reset();
      if (esErrorEnlaceInvalido(error)) {
        setErrorGuardarClave(null);
        setCodigoActivo(null);
        setEstado({ tipo: 'error', modo: 'resetPassword', error, vencidoOUsado: true });
      } else {
        setErrorGuardarClave(error);
      }
    },
  });

  // Limpia la query de la URL en cuanto termina el montaje (cancelable ante StrictMode) para no
  // dejar oobCode en el historial ni en Referer mientras corre la solicitud a Firebase.
  useEffect(() => {
    if (!inicial.habiaQuery) return;
    const temporizador = setTimeout(() => {
      establecerParametros({}, { replace: true });
    }, 0);
    return () => clearTimeout(temporizador);
  }, [establecerParametros, inicial.habiaQuery]);

  // Ejecuta applyActionCode (verifyEmail, verifyAndChangeEmail) o verifyPasswordResetCode.
  useEffect(() => {
    const modo = inicial.modo;
    if (!modo || !codigoActivo) return;
    if (estado.tipo !== 'cargando') return;

    let activo = true;
    const claveVuelo = `${modo}:${codigoActivo}:${intento}`;
    const tarea =
      modo === 'resetPassword'
        ? ejecutarUnaVez(claveVuelo, () => comprobarCodigoRecuperacion(codigoActivo))
        : ejecutarUnaVez(claveVuelo, () => aplicarVerificacionCorreo(codigoActivo));

    void tarea
      .then((resultado) => {
        if (!activo) return;
        if (modo === 'resetPassword') {
          setEstado({
            tipo: 'formulario-clave',
            correo: typeof resultado === 'string' ? resultado : '',
          });
        } else {
          setCodigoActivo(null);
          setEstado({ tipo: modo === 'verifyEmail' ? 'verificado' : 'correo-cambiado' });
        }
      })
      .catch((error: unknown) => {
        if (!activo) return;
        const vencidoOUsado = esErrorEnlaceInvalido(error);
        if (vencidoOUsado) setCodigoActivo(null);
        setEstado({ tipo: 'error', modo, error, vencidoOUsado });
      });

    return () => {
      activo = false;
    };
  }, [codigoActivo, estado.tipo, inicial.modo, intento]);

  return (
    <MarcoAcceso titulo={tituloDe(estado)} contexto={null}>
      {estado.tipo === 'cargando' ? (
        <p
          role="status"
          aria-live="polite"
          className={cn(tipografia.cuerpo, 'text-texto-secundario')}
        >
          {EN_CURSO[estado.modo]}
        </p>
      ) : null}

      {estado.tipo === 'no-soportado' ? (
        <div className="grid gap-4">
          <AvisoError mensaje={t.noSoportado} />
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.irIniciarSesion}
            </Link>
          </p>
        </div>
      ) : null}

      {estado.tipo === 'sin-codigo' ? (
        <div className="grid gap-4">
          <AvisoError mensaje={t.sinCodigo} />
          <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
            {COMO_PEDIR[estado.modo]}
          </p>
          <div className="grid gap-2 text-center">
            {estado.modo === 'resetPassword' ? (
              <Link
                to="/recuperar-clave"
                className={cn(
                  tipografia.textoChico,
                  'font-semibold text-tinta underline underline-offset-4',
                )}
              >
                {t.pedirOtroEnlace}
              </Link>
            ) : null}
            <Link
              to="/iniciar-sesion"
              className={cn(
                tipografia.textoChico,
                'font-semibold text-texto-secundario hover:text-tinta hover:underline',
              )}
            >
              {t.irIniciarSesion}
            </Link>
          </div>
        </div>
      ) : null}

      {estado.tipo === 'verificado' ? (
        <div className="grid gap-4">
          <AvisoExito mensaje={t.verificado} />
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.verificadoPanel}</p>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.irIniciarSesion}
            </Link>
          </p>
        </div>
      ) : null}

      {estado.tipo === 'correo-cambiado' ? (
        <div className="grid gap-4">
          <AvisoExito mensaje={t.correoCambiado} />
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.irIniciarSesion}
            </Link>
          </p>
        </div>
      ) : null}

      {estado.tipo === 'formulario-clave' ? (
        <Form {...formulario}>
          <form
            noValidate
            className="grid gap-4"
            onSubmit={formulario.handleSubmit((datos) => guardarClave.mutate(datos))}
          >
            {errorGuardarClave !== null ? (
              <div className="grid gap-1.5">
                <AvisoError mensaje={mensajeDeError(errorGuardarClave)} />
                <DiagnosticoFirebase error={errorGuardarClave} />
              </div>
            ) : null}
            <CampoTexto
              control={formulario.control}
              nombre="clave"
              etiqueta={t.nuevaClave}
              ayuda={t.ayudaClave}
              type="password"
              icono={Lock}
              autoComplete="new-password"
            />
            <CampoTexto
              control={formulario.control}
              nombre="confirmarClave"
              etiqueta={t.confirmarClave}
              type="password"
              icono={Lock}
              autoComplete="new-password"
            />
            <Button
              type="submit"
              disabled={guardarClave.isPending}
              aria-busy={guardarClave.isPending}
            >
              {guardarClave.isPending ? t.guardandoClave : t.guardarClave}
            </Button>
          </form>
        </Form>
      ) : null}

      {estado.tipo === 'clave-actualizada' ? (
        <div className="grid gap-4">
          <AvisoExito mensaje={t.claveActualizada} />
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.irIniciarSesion}
            </Link>
          </p>
        </div>
      ) : null}

      {estado.tipo === 'clave-cierre-fallido' ? (
        <div className="grid gap-4">
          <AvisoError
            mensaje={
              estado.tokenVencido
                ? t.cierreTokenVencido
                : estado.idToken
                  ? t.claveActualizadaSinCierre
                  : t.claveActualizadaSinReintento
            }
          />
          {estado.idToken ? (
            <Button
              type="button"
              disabled={reintentarCierre.isPending}
              aria-busy={reintentarCierre.isPending}
              onClick={() => reintentarCierre.mutate(estado.idToken!)}
            >
              {reintentarCierre.isPending ? t.reintentandoCierre : t.reintentar}
            </Button>
          ) : null}
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.irIniciarSesion}
            </Link>
          </p>
        </div>
      ) : null}

      {estado.tipo === 'error' ? (
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <AvisoError mensaje={mensajeDeError(estado.error)} />
            <DiagnosticoFirebase error={estado.error} />
          </div>
          <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
            {COMO_PEDIR[estado.modo]}
          </p>
          {!estado.vencidoOUsado && codigoActivo ? (
            <Button
              type="button"
              onClick={() => {
                setIntento((actual) => actual + 1);
                setEstado({ tipo: 'cargando', modo: estado.modo });
              }}
            >
              {t.reintentar}
            </Button>
          ) : null}
          <div className="grid gap-2 text-center">
            {estado.modo === 'resetPassword' ? (
              <Link
                to="/recuperar-clave"
                className={cn(
                  tipografia.textoChico,
                  'font-semibold text-tinta underline underline-offset-4',
                )}
              >
                {t.pedirOtroEnlace}
              </Link>
            ) : null}
            <Link
              to="/iniciar-sesion"
              className={cn(
                tipografia.textoChico,
                'font-semibold text-texto-secundario hover:text-tinta hover:underline',
              )}
            >
              {t.irIniciarSesion}
            </Link>
          </div>
        </div>
      ) : null}
    </MarcoAcceso>
  );
}
