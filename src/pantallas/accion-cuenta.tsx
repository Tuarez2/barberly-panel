// /accion-cuenta (AUT-01, AUT-02, AUT-07, D-40, D-81): pagina publica para enlaces de correo de
// Firebase Authentication (verifyEmail, resetPassword y, con D-139, verifyAndChangeEmail). Usa siempre la configuracion fija del
// panel (ignora apiKey y continueUrl), no persiste ni registra oobCode y limpia la URL al procesar.
import { Lock } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';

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
  | { tipo: 'formulario-clave' }
  | { tipo: 'clave-actualizada' }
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

  const guardarClave = useMutation({
    mutationFn: async ({ clave }: SalidaNuevaClave) => {
      if (!codigoActivo)
        throw Object.assign(new Error('invalid'), { code: 'auth/invalid-action-code' });
      await confirmarNuevaClave(codigoActivo, clave);
    },
    onSuccess: () => {
      setCodigoActivo(null);
      setEstado({ tipo: 'clave-actualizada' });
    },
    onError: (error) => {
      if (esErrorEnlaceInvalido(error)) {
        setCodigoActivo(null);
        setEstado({ tipo: 'error', modo: 'resetPassword', error, vencidoOUsado: true });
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
      .then(() => {
        if (!activo) return;
        if (modo === 'resetPassword') {
          setEstado({ tipo: 'formulario-clave' });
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
            {guardarClave.isError ? (
              <div className="grid gap-1.5">
                <AvisoError mensaje={mensajeDeError(guardarClave.error)} />
                <DiagnosticoFirebase error={guardarClave.error} />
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
