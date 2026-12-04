// /verificar-correo (D-40, sin nodo): la API respondio CORREO_NO_VERIFICADO y ya se envio el enlace.
// "Ya verifiqué" recarga el usuario de Firebase, pide un ID token nuevo y vuelve a canjear; "Reenviar"
// envia otro enlace. El usuario de Firebase vive en memoria: si se recarga la pagina, se vuelve a
// iniciar sesion.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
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

export function VerificarCorreo() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [usuario] = useState(usuarioActual);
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

  if (!usuario) return <Navigate to="/iniciar-sesion" replace />;

  const ocupado = comprobar.isPending || reenviar.isPending;
  const error = comprobar.isError ? comprobar.error : reenviar.isError ? reenviar.error : null;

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
