// Diálogo reutilizable de reautenticación reciente con Firebase (D-56, D-153):
// lo comparten Eliminar cuenta, Cerrar barbería, Enviar transferencia y Aceptar transferencia.
// Soporta confirmación textual opcional (p. ej. ELIMINAR o CERRAR), correo/contraseña y Google,
// bloqueo contra doble clic y cierre seguro de Firebase si falla la llamada a la API.
import { type ReactNode, useId, useRef, useState } from 'react';

import { AvisoError } from '@/componentes/aviso-error';
import { Button } from '@/componentes/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog';
import { Input } from '@/componentes/ui/input';
import {
  reautenticarConCorreo,
  reautenticarConGoogle,
  type ReautenticacionSensible,
} from '@/firebase/acceso';
import type { MetodoAcceso } from '@/sesion/almacen-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const tr = textos.reautenticacion;

export interface PropsDialogoReautenticacion {
  abierto: boolean;
  alCambiarAbierto: (abierto: boolean) => void;
  titulo: string;
  descripcion: string;
  contenido?: ReactNode;
  correo: string;
  metodoAcceso: MetodoAcceso | null;
  palabraConfirmacion?: string;
  etiquetaConfirmacion?: string;
  ayudaConfirmacion?: string;
  errorConfirmacionTexto?: string;
  varianteBoton?: 'default' | 'destructive';
  etiquetaBotonCorreo: string;
  etiquetaBotonGoogle: string;
  etiquetaCargando: string;
  etiquetaCancelar?: string;
  // Debe resolver si la accion en API tuvo exito; si lanza, se cierra Firebase y se muestra error.
  alConfirmar: (reautenticacion: ReautenticacionSensible) => Promise<void>;
  // Opcional: contenido extra debajo del mensaje de error (p. ej. enlace ante 409).
  renderizarErrorExtra?: (error: unknown) => ReactNode;
}

export function DialogoReautenticacion({
  abierto,
  alCambiarAbierto,
  titulo,
  descripcion,
  contenido,
  correo,
  metodoAcceso,
  palabraConfirmacion,
  etiquetaConfirmacion,
  ayudaConfirmacion,
  errorConfirmacionTexto,
  varianteBoton = 'default',
  etiquetaBotonCorreo,
  etiquetaBotonGoogle,
  etiquetaCargando,
  etiquetaCancelar = tr.cancelar,
  alConfirmar,
  renderizarErrorExtra,
}: PropsDialogoReautenticacion) {
  const idConfirmacion = useId();
  const idClave = useId();
  const enviandoRef = useRef(false);

  const [abiertoPrevio, setAbiertoPrevio] = useState(abierto);
  const [confirmacion, setConfirmacion] = useState('');
  const [clave, setClave] = useState('');
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [errorClave, setErrorClave] = useState<string | null>(null);
  const [ultimoError, setUltimoError] = useState<unknown>(null);
  const [procesando, setProcesando] = useState<'correo' | 'google' | null>(null);

  const ocupado = procesando !== null;
  const mostrarCorreo = metodoAcceso !== 'google';
  const mostrarGoogle = metodoAcceso !== 'correo';

  // D-153: al cerrarse por cualquier vía (Cancelar, Escape, clic fuera o cambio externo de prop),
  // limpia contraseña, palabra de confirmación y errores para que al reabrir empiece en blanco.
  if (abierto !== abiertoPrevio) {
    setAbiertoPrevio(abierto);
    if (!abierto) {
      setConfirmacion('');
      setClave('');
      setErrorConfirmacion(null);
      setErrorClave(null);
      setUltimoError(null);
    }
  }

  function reiniciar() {
    setConfirmacion('');
    setClave('');
    setErrorConfirmacion(null);
    setErrorClave(null);
    setUltimoError(null);
  }

  function cerrarDialogo() {
    if (ocupado) return;
    reiniciar();
    alCambiarAbierto(false);
  }

  function validarConfirmacion(): boolean {
    if (!palabraConfirmacion) return true;
    if (confirmacion.trim() !== palabraConfirmacion) {
      setErrorConfirmacion(
        errorConfirmacionTexto ?? `Escribe ${palabraConfirmacion} para continuar.`,
      );
      return false;
    }
    setErrorConfirmacion(null);
    return true;
  }

  async function ejecutar(
    modo: 'correo' | 'google',
    reautenticar: () => Promise<ReautenticacionSensible>,
  ) {
    if (enviandoRef.current || ocupado) return;
    enviandoRef.current = true;
    setUltimoError(null);
    setProcesando(modo);
    let sesionFirebase: ReautenticacionSensible | null = null;
    try {
      sesionFirebase = await reautenticar();
      await alConfirmar(sesionFirebase);
      await sesionFirebase.cerrarSesionFirebase().catch(() => undefined);
      reiniciar();
      alCambiarAbierto(false);
    } catch (error) {
      if (sesionFirebase) {
        await sesionFirebase.cerrarSesionFirebase().catch(() => undefined);
      }
      setUltimoError(error);
    } finally {
      enviandoRef.current = false;
      setProcesando(null);
    }
  }

  function confirmarConCorreo() {
    if (!validarConfirmacion()) return;
    if (!clave) {
      setErrorClave(tr.claveError);
      return;
    }
    setErrorClave(null);
    void ejecutar('correo', () => reautenticarConCorreo({ correo, clave }));
  }

  function confirmarConGoogle() {
    if (!validarConfirmacion()) return;
    void ejecutar('google', () => reautenticarConGoogle());
  }

  const errorGeneral = ultimoError !== null ? mensajeDeError(ultimoError) : null;
  const extraError =
    ultimoError !== null && renderizarErrorExtra ? renderizarErrorExtra(ultimoError) : null;

  return (
    <Dialog
      open={abierto}
      onOpenChange={(siguiente) => {
        if (ocupado) return;
        if (!siguiente) {
          reiniciar();
        }
        alCambiarAbierto(siguiente);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription>{descripcion}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          {contenido}

          {errorGeneral ? (
            <div className="grid gap-2">
              <AvisoError mensaje={errorGeneral} />
              {extraError}
            </div>
          ) : null}

          {palabraConfirmacion ? (
            <div className="grid gap-1.5">
              <label htmlFor={idConfirmacion} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                {etiquetaConfirmacion}
              </label>
              <Input
                id={idConfirmacion}
                type="text"
                autoComplete="off"
                disabled={ocupado}
                value={confirmacion}
                aria-invalid={Boolean(errorConfirmacion)}
                aria-describedby={errorConfirmacion ? `${idConfirmacion}-error` : undefined}
                onChange={(evento) => {
                  setConfirmacion(evento.target.value);
                  setErrorConfirmacion(null);
                }}
              />
              {ayudaConfirmacion ? (
                <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {ayudaConfirmacion}
                </span>
              ) : null}
              {errorConfirmacion ? (
                <p
                  id={`${idConfirmacion}-error`}
                  className={cn(tipografia.textoChico, 'text-error')}
                >
                  {errorConfirmacion}
                </p>
              ) : null}
            </div>
          ) : null}

          {mostrarCorreo ? (
            <div className="grid gap-1.5">
              <label htmlFor={idClave} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                {tr.claveEtiqueta}
              </label>
              <Input
                id={idClave}
                type="password"
                autoComplete="current-password"
                disabled={ocupado}
                value={clave}
                aria-invalid={Boolean(errorClave)}
                aria-describedby={errorClave ? `${idClave}-error` : undefined}
                onChange={(evento) => {
                  setClave(evento.target.value);
                  setErrorClave(null);
                }}
              />
              <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {tr.claveAyuda}
              </span>
              {errorClave ? (
                <p id={`${idClave}-error`} className={cn(tipografia.textoChico, 'text-error')}>
                  {errorClave}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-2">
            {mostrarCorreo ? (
              <Button
                type="button"
                variant={varianteBoton}
                disabled={ocupado}
                aria-busy={procesando === 'correo'}
                onClick={confirmarConCorreo}
              >
                {procesando === 'correo' ? etiquetaCargando : etiquetaBotonCorreo}
              </Button>
            ) : null}

            {mostrarCorreo && mostrarGoogle ? (
              <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
                {tr.separadorGoogle}
              </p>
            ) : null}

            {mostrarGoogle ? (
              <Button
                type="button"
                variant={mostrarCorreo ? 'outline' : varianteBoton}
                disabled={ocupado}
                aria-busy={procesando === 'google'}
                onClick={confirmarConGoogle}
              >
                {procesando === 'google' ? etiquetaCargando : etiquetaBotonGoogle}
              </Button>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={ocupado} onClick={cerrarDialogo}>
            {etiquetaCancelar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
