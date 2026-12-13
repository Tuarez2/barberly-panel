// /verificar-correo (D-40, D-81, sin nodo): la API respondio CORREO_NO_VERIFICADO y ya se envio el
// enlace. "Ya verifiqué" recarga el usuario de Firebase, pide un ID token nuevo y vuelve a canjear;
// al volver a la pestaña (focus o visibilitychange) tambien comprueba sola respetando un intervalo
// minimo de 5 s y sin mostrar error si sigue sin verificar. "Reenviar" envia otro enlace. El
// usuario de Firebase vive en memoria: si se recarga la pagina, se vuelve a iniciar sesion.
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { cerrarFirebase, enviarVerificacion, usuarioActual } from '@/firebase/acceso';
import { canjear, esCorreoNoVerificado } from '@/sesion/acceso-firebase';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';
import { mensajeDeAcceso } from '@/textos/errores';

export const INTERVALO_AUTO_COMPROBACION_MS = 5_000;

export function VerificarCorreo() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [usuario] = useState(usuarioActual);
  const [mostrarErrorComprobacion, setMostrarErrorComprobacion] = useState(false);
  const aceptarTerminos =
    (ubicacion.state as { aceptarTerminos?: unknown } | null)?.aceptarTerminos === true;
  const t = textos.verificarCorreo;

  const comprobar = useMutation({
    mutationFn: () =>
      usuario ? canjear(usuario, true, aceptarTerminos) : Promise.reject(new Error('Sin usuario')),
    onSuccess: entrar,
  });
  const reenviar = useMutation({
    mutationFn: () => (usuario ? enviarVerificacion(usuario) : Promise.resolve()),
  });

  const ocupado = comprobar.isPending || reenviar.isPending;
  const ocupadoRef = useRef(ocupado);
  const ultimaComprobacionRef = useRef(0);
  const mutarComprobarRef = useRef(comprobar.mutate);
  useEffect(() => {
    ocupadoRef.current = ocupado;
    mutarComprobarRef.current = comprobar.mutate;
  }, [comprobar.mutate, ocupado]);

  // D-81: al volver a la pestaña comprueba sola si ya se verifico el correo, con cooldown de 5 s y
  // en silencio si todavia no esta verificado.
  useEffect(() => {
    if (!usuario) return;
    const comprobarAlVolver = () => {
      if (ocupadoRef.current) return;
      const ahora = Date.now();
      if (ahora - ultimaComprobacionRef.current < INTERVALO_AUTO_COMPROBACION_MS) return;
      ultimaComprobacionRef.current = ahora;
      setMostrarErrorComprobacion(false);
      mutarComprobarRef.current();
    };
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible') comprobarAlVolver();
    };
    window.addEventListener('focus', comprobarAlVolver);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.removeEventListener('focus', comprobarAlVolver);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [usuario]);

  if (!usuario) return <Navigate to="/iniciar-sesion" replace />;

  const errorComprobacion =
    comprobar.isError && (mostrarErrorComprobacion || !esCorreoNoVerificado(comprobar.error))
      ? comprobar.error
      : null;
  const error = errorComprobacion ?? (reenviar.isError ? reenviar.error : null);

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo(usuario.email ?? '')}>
      <div className="grid gap-4">
        {error ? (
          <AvisoError
            mensaje={esCorreoNoVerificado(error) ? t.sinVerificar : mensajeDeAcceso(error)}
          />
        ) : null}
        {reenviar.isSuccess && !error ? <AvisoExito mensaje={t.reenviado} /> : null}
        <Button
          type="button"
          disabled={ocupado}
          aria-busy={comprobar.isPending}
          onClick={() => {
            ultimaComprobacionRef.current = Date.now();
            setMostrarErrorComprobacion(true);
            reenviar.reset();
            comprobar.mutate();
          }}
        >
          {comprobar.isPending ? t.comprobando : t.yaVerifique}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={ocupado}
          aria-busy={reenviar.isPending}
          onClick={() => {
            setMostrarErrorComprobacion(false);
            comprobar.reset();
            reenviar.mutate();
          }}
        >
          {reenviar.isPending ? t.reenviando : t.reenviar}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={ocupado}
          onClick={() => {
            void cerrarFirebase().then(() => navegar('/iniciar-sesion', { replace: true }));
          }}
        >
          {t.otraCuenta}
        </Button>
      </div>
    </MarcoAcceso>
  );
}
