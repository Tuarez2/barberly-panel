// Sección y diálogo "Eliminar cuenta" dentro de /perfil (D-56, RNF-22, RN-CTA-B, RN-CTA-C):
// exige escribir ELIMINAR y reautenticación reciente en Firebase (correo o Google). Si la API
// responde 204, intenta deleteUser en Firebase, limpia la sesión y lleva a /iniciar-sesion. Si la
// API responde PROPIETARIO_CON_BARBERIA_ACTIVA (409), muestra el motivo y conserva la sesión.
import { Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { useNavigate } from 'react-router';

import { CONFIRMACION_ELIMINAR_CUENTA } from '@/api/contrato';
import { eliminarCuenta } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/componentes/ui/dialog';
import { Input } from '@/componentes/ui/input';
import {
  reautenticarConCorreoParaEliminar,
  reautenticarConGoogleParaEliminar,
  type ReautenticacionEliminar,
} from '@/firebase/acceso';
import type { MetodoAcceso } from '@/sesion/almacen-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.editarPerfil.eliminar;

interface Props {
  correo: string;
  metodoAcceso: MetodoAcceso | null;
}

export function SeccionEliminarCuenta({ correo, metodoAcceso }: Props) {
  const idConfirmacion = useId();
  const idClave = useId();
  const { salir, marcarCierreManual } = useSesion();
  const navegar = useNavigate();

  const [abierto, setAbierto] = useState(false);
  const [confirmacion, setConfirmacion] = useState('');
  const [clave, setClave] = useState('');
  const [errorConfirmacion, setErrorConfirmacion] = useState<string | null>(null);
  const [errorClave, setErrorClave] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [procesando, setProcesando] = useState<'correo' | 'google' | null>(null);

  const ocupado = procesando !== null;
  const mostrarCorreo = metodoAcceso !== 'google';
  const mostrarGoogle = metodoAcceso !== 'correo';

  function reiniciar() {
    setConfirmacion('');
    setClave('');
    setErrorConfirmacion(null);
    setErrorClave(null);
    setErrorGeneral(null);
  }

  function validarConfirmacion(): boolean {
    if (confirmacion.trim() !== CONFIRMACION_ELIMINAR_CUENTA) {
      setErrorConfirmacion(t.confirmacionError);
      return false;
    }
    setErrorConfirmacion(null);
    return true;
  }

  async function ejecutar(
    modo: 'correo' | 'google',
    reautenticar: () => Promise<ReautenticacionEliminar>,
  ) {
    if (ocupado) return;
    setErrorGeneral(null);
    setProcesando(modo);
    let sesionFirebase: ReautenticacionEliminar | null = null;
    try {
      sesionFirebase = await reautenticar();
      await eliminarCuenta({
        confirmacion: CONFIRMACION_ELIMINAR_CUENTA,
        idToken: sesionFirebase.idToken,
      });
      // D-147 (T10.330): cuenta eliminada, desde aqui es salida manual aunque llegue un 401.
      marcarCierreManual();
      // Si la API ya anonimizó la cuenta (204), un error en deleteUser no impide cerrar la sesión.
      await sesionFirebase.eliminarEnFirebase().catch(() => undefined);
      setAbierto(false);
      await salir();
      void navegar('/iniciar-sesion', { replace: true });
    } catch (error) {
      if (sesionFirebase) {
        await sesionFirebase.cerrarSesionFirebase().catch(() => undefined);
      }
      setErrorGeneral(mensajeDeError(error));
    } finally {
      setProcesando(null);
    }
  }

  function eliminarConCorreo() {
    if (!validarConfirmacion()) return;
    if (!clave) {
      setErrorClave(t.claveError);
      return;
    }
    setErrorClave(null);
    void ejecutar('correo', () => reautenticarConCorreoParaEliminar({ correo, clave }));
  }

  function eliminarConGoogle() {
    if (!validarConfirmacion()) return;
    void ejecutar('google', () => reautenticarConGoogleParaEliminar());
  }

  return (
    <Card className="border-error/40">
      <CardContent className="flex flex-wrap items-center justify-between gap-4">
        <div className="grid gap-1">
          <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.titulo}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.subtitulo}</p>
        </div>

        <Dialog
          open={abierto}
          onOpenChange={(siguiente) => {
            if (ocupado) return;
            setAbierto(siguiente);
            if (siguiente) reiniciar();
          }}
        >
          <DialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="border-error/60 text-error hover:bg-error/10"
            >
              <Trash2 aria-hidden="true" strokeWidth={1.75} />
              {t.botonAbrir}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.titulo}</DialogTitle>
              <DialogDescription>{t.subtitulo}</DialogDescription>
            </DialogHeader>

            <div className="grid gap-4">
              <div className="grid gap-2 rounded-chico border border-borde bg-fondo p-4">
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.quePasaTitulo}</p>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.seBorra}</p>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.seConserva}</p>
                <p className={cn(tipografia.textoChico, 'font-semibold text-tinta')}>
                  {t.condiciones}
                </p>
              </div>

              {errorGeneral ? <AvisoError mensaje={errorGeneral} /> : null}

              <div className="grid gap-1.5">
                <label
                  htmlFor={idConfirmacion}
                  className={cn(tipografia.cuerpoFuerte, 'text-tinta')}
                >
                  {t.confirmacionEtiqueta}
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
                <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.confirmacionAyuda}
                </span>
                {errorConfirmacion ? (
                  <p
                    id={`${idConfirmacion}-error`}
                    className={cn(tipografia.textoChico, 'text-error')}
                  >
                    {errorConfirmacion}
                  </p>
                ) : null}
              </div>

              {mostrarCorreo ? (
                <div className="grid gap-1.5">
                  <label htmlFor={idClave} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                    {t.claveEtiqueta}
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
                    {t.claveAyuda}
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
                    variant="destructive"
                    disabled={ocupado}
                    aria-busy={procesando === 'correo'}
                    onClick={eliminarConCorreo}
                  >
                    {procesando === 'correo' ? t.cargando : t.botonCorreo}
                  </Button>
                ) : null}

                {mostrarCorreo && mostrarGoogle ? (
                  <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
                    {t.separadorGoogle}
                  </p>
                ) : null}

                {mostrarGoogle ? (
                  <Button
                    type="button"
                    variant={mostrarCorreo ? 'outline' : 'destructive'}
                    disabled={ocupado}
                    aria-busy={procesando === 'google'}
                    onClick={eliminarConGoogle}
                  >
                    {procesando === 'google' ? t.cargando : t.botonGoogle}
                  </Button>
                ) : null}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={ocupado}
                onClick={() => setAbierto(false)}
              >
                {t.cancelar}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
