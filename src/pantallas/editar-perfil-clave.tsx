// Sección "Cambiar contraseña" dentro de /perfil (D-56, D-149): solo visible para cuentas con
// correo y contraseña o sesiones previas con método desconocido. Reautentica en Firebase, ejecuta
// updatePassword, obtiene un idToken reciente (forzado), cierra Firebase y llama a
// POST /usuarios/yo/sesiones/cerrar-otras. Si falla el cierre, informa con claridad y ofrece
// "Reintentar" repitiendo solo el cierre con el idToken en memoria (nunca la contraseña).
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, useId, useState } from 'react';

import { cerrarOtrasSesiones } from '@/api/autenticacion';
import { ErrorApi } from '@/api/cliente';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { avisarExito } from '@/componentes/avisos';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Input } from '@/componentes/ui/input';
import { cambiarClaveConCorreo, enviarRecuperacion } from '@/firebase/acceso';
import type { MetodoAcceso } from '@/sesion/almacen-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { codigoFirebase, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.editarPerfil.clave;

const CODIGOS_CREDENCIAL = new Set([
  'auth/invalid-credential',
  'auth/invalid-login-credentials',
  'auth/wrong-password',
]);

const CODIGOS_SOLO_GOOGLE = new Set([
  'auth/solo-google',
  'auth/account-exists-with-different-credential',
  'auth/operation-not-allowed',
]);

function validarNuevaClave(clave: string): string | null {
  if (clave.length < 8) return t.errores.nuevaCorta;
  if (!/[A-Za-z]/.test(clave) || !/\d/.test(clave)) return t.errores.nuevaFormato;
  return null;
}

function mensajeErrorClave(error: unknown, metodoAcceso: MetodoAcceso | null): string {
  const codigo = codigoFirebase(error);
  if (codigo && CODIGOS_SOLO_GOOGLE.has(codigo)) {
    return mensajeDeError({ code: 'auth/solo-google' });
  }
  if (codigo && CODIGOS_CREDENCIAL.has(codigo)) {
    return metodoAcceso === null ? t.errorDesconocidoGoogle : t.errorActual;
  }
  return mensajeDeError(error);
}

function esReautenticacionVencida(error: unknown): boolean {
  return error instanceof ErrorApi && error.codigo === 'REAUTENTICACION_REQUERIDA';
}

type EstadoCierre =
  | { tipo: 'ninguno' }
  | { tipo: 'completo' }
  | { tipo: 'fallido'; idToken: string | null; tokenVencido: boolean };

interface Props {
  correo: string;
  metodoAcceso: MetodoAcceso | null;
}

export function SeccionCambiarClave({ correo, metodoAcceso }: Props) {
  const idActual = useId();
  const idNueva = useId();
  const idConfirmar = useId();
  const [claveActual, setClaveActual] = useState('');
  const [claveNueva, setClaveNueva] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [errores, setErrores] = useState<{ actual?: string; nueva?: string; confirmar?: string }>(
    {},
  );
  const [enlaceEnviado, setEnlaceEnviado] = useState(false);
  const [errorCambio, setErrorCambio] = useState<unknown>(null);
  const [estadoCierre, setEstadoCierre] = useState<EstadoCierre>({ tipo: 'ninguno' });

  const cierre = useMutation({
    mutationFn: (idToken: string) => cerrarOtrasSesiones(idToken),
    gcTime: 0,
    onSuccess: () => {
      cierre.reset();
      setEstadoCierre({ tipo: 'completo' });
      avisarExito(t.actualizada);
    },
    onError: (error, idToken) => {
      cierre.reset();
      const tokenVencido = esReautenticacionVencida(error);
      setEstadoCierre({
        tipo: 'fallido',
        idToken: tokenVencido ? null : idToken,
        tokenVencido,
      });
    },
  });

  const mutacion = useMutation({
    mutationFn: async (entrada: { correo: string; claveActual: string; claveNueva: string }) => {
      const { idToken } = await cambiarClaveConCorreo(entrada);
      if (!idToken) {
        return { cerradas: false as const, idToken: null, tokenVencido: false };
      }
      try {
        await cerrarOtrasSesiones(idToken);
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
      mutacion.reset();
      setErrorCambio(null);
      setClaveActual('');
      setClaveNueva('');
      setConfirmacion('');
      if (resultado.cerradas) {
        setEstadoCierre({ tipo: 'completo' });
        avisarExito(t.actualizada);
      } else {
        setEstadoCierre({
          tipo: 'fallido',
          idToken: resultado.idToken,
          tokenVencido: resultado.tokenVencido,
        });
      }
    },
    onError: (error) => {
      mutacion.reset();
      setErrorCambio(error);
    },
  });

  const recuperacion = useMutation({
    mutationFn: () => enviarRecuperacion(correo),
    onSuccess: () => setEnlaceEnviado(true),
  });

  function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    mutacion.reset();
    cierre.reset();
    setErrorCambio(null);
    setEstadoCierre({ tipo: 'ninguno' });
    const encontrados: { actual?: string; nueva?: string; confirmar?: string } = {};
    if (!claveActual) encontrados.actual = t.errores.actualVacia;
    const errorNueva = validarNuevaClave(claveNueva);
    if (errorNueva) encontrados.nueva = errorNueva;
    if (claveNueva !== confirmacion) encontrados.confirmar = t.errores.noCoincide;
    setErrores(encontrados);
    if (Object.keys(encontrados).length > 0) return;
    mutacion.mutate({ correo, claveActual, claveNueva });
  }

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="grid gap-1">
          <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.titulo}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.subtitulo}</p>
        </div>

        {errorCambio !== null ? (
          <AvisoError mensaje={mensajeErrorClave(errorCambio, metodoAcceso)} />
        ) : null}
        {estadoCierre.tipo === 'completo' ? <AvisoExito mensaje={t.actualizada} /> : null}
        {estadoCierre.tipo === 'fallido' ? (
          <div className="grid gap-2">
            <AvisoError
              mensaje={
                estadoCierre.tokenVencido
                  ? t.cierreTokenVencido
                  : estadoCierre.idToken
                    ? t.cierreFallido
                    : t.cierreSinReintento
              }
            />
            {estadoCierre.idToken ? (
              <div>
                <Button
                  type="button"
                  variant="outline"
                  disabled={cierre.isPending}
                  aria-busy={cierre.isPending}
                  onClick={() => cierre.mutate(estadoCierre.idToken!)}
                >
                  {cierre.isPending ? t.reintentandoCierre : t.reintentarCierre}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
        {enlaceEnviado ? <AvisoExito mensaje={t.enlaceEnviado} /> : null}
        {recuperacion.isError ? <AvisoError mensaje={mensajeDeError(recuperacion.error)} /> : null}

        <form noValidate onSubmit={alEnviar} className="grid gap-4 lg:grid-cols-3">
          <div className="grid gap-1.5">
            <label htmlFor={idActual} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {t.actual}
            </label>
            <Input
              id={idActual}
              type="password"
              autoComplete="current-password"
              value={claveActual}
              aria-invalid={Boolean(errores.actual)}
              aria-describedby={errores.actual ? `${idActual}-error` : undefined}
              onChange={(evento) => {
                setClaveActual(evento.target.value);
                setErrores((anterior) => ({ ...anterior, actual: undefined }));
              }}
            />
            {errores.actual ? (
              <p id={`${idActual}-error`} className={cn(tipografia.textoChico, 'text-error')}>
                {errores.actual}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={idNueva} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {t.nueva}
            </label>
            <Input
              id={idNueva}
              type="password"
              autoComplete="new-password"
              value={claveNueva}
              aria-invalid={Boolean(errores.nueva)}
              aria-describedby={errores.nueva ? `${idNueva}-error` : undefined}
              onChange={(evento) => {
                setClaveNueva(evento.target.value);
                setErrores((anterior) => ({ ...anterior, nueva: undefined }));
              }}
            />
            {errores.nueva ? (
              <p id={`${idNueva}-error`} className={cn(tipografia.textoChico, 'text-error')}>
                {errores.nueva}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <label htmlFor={idConfirmar} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {t.confirmar}
            </label>
            <Input
              id={idConfirmar}
              type="password"
              autoComplete="new-password"
              value={confirmacion}
              aria-invalid={Boolean(errores.confirmar)}
              aria-describedby={errores.confirmar ? `${idConfirmar}-error` : undefined}
              onChange={(evento) => {
                setConfirmacion(evento.target.value);
                setErrores((anterior) => ({ ...anterior, confirmar: undefined }));
              }}
            />
            {errores.confirmar ? (
              <p id={`${idConfirmar}-error`} className={cn(tipografia.textoChico, 'text-error')}>
                {errores.confirmar}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3 lg:col-span-3">
            <Button
              type="submit"
              disabled={mutacion.isPending || cierre.isPending}
              aria-busy={mutacion.isPending}
            >
              {mutacion.isPending ? t.guardando : t.guardar}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={recuperacion.isPending}
              aria-busy={recuperacion.isPending}
              onClick={() => {
                setEnlaceEnviado(false);
                recuperacion.mutate();
              }}
            >
              {recuperacion.isPending ? t.enviandoEnlace : t.olvide}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
