// /aceptar-terminos (D-53, RN-CTA-A): cuando el usuario tiene el perfil completo pero aun no
// acepta la version vigente de Terminos y Politica de privacidad.
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { VERSION_TERMINOS_VIGENTE } from '@/api/contrato';
import { aceptarTerminos } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { CasillaTerminos } from '@/componentes/casilla-terminos';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

export function AceptarTerminos() {
  const { perfil, recargarPerfil } = useSesion();
  const [marcado, setMarcado] = useState(false);
  const [errorCasilla, setErrorCasilla] = useState<string | undefined>();
  const version = perfil?.versionTerminosVigente ?? VERSION_TERMINOS_VIGENTE;
  const t = textos.terminos;

  const mutacion = useMutation({
    mutationFn: async () => {
      await aceptarTerminos(version);
      await recargarPerfil();
    },
  });

  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!marcado) {
      setErrorCasilla(t.obligatorio);
      return;
    }
    setErrorCasilla(undefined);
    mutacion.mutate();
  }

  return (
    <MarcoAcceso titulo={t.tituloPantalla} subtitulo={t.subtituloPantalla}>
      <form noValidate className="grid gap-4" onSubmit={enviar}>
        {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {t.versionVigente(version)}
        </p>
        <CasillaTerminos
          marcado={marcado}
          alCambiar={(valor) => {
            setMarcado(valor);
            if (valor) setErrorCasilla(undefined);
          }}
          error={errorCasilla}
          deshabilitado={mutacion.isPending}
        />
        <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
          {mutacion.isPending ? t.aceptando : t.aceptar}
        </Button>
        <BotonCerrarSesion variante="outline" />
      </form>
    </MarcoAcceso>
  );
}
