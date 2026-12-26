// /verificar-correo (D-40, D-81, E4D.BS D-151 T10.341): la API respondio CORREO_NO_VERIFICADO.
// Comprueba al pulsar "Ya verifiqué", al volver a la pestaña (cooldown 5 s) o al instante cuando
// /accion-cuenta avisa por BroadcastChannel (incluso en segundo plano; si había una comprobación en
// curso, la encola al terminar). Incluye cuenta regresiva de 60 s en Reenviar, nota "Solo sirve el
// correo más reciente", "Abrir Gmail" solo para @gmail.com y "Corregirlo" solo viniendo de /registro.
import { useMutation } from '@tanstack/react-query';
import { Clock, ExternalLink, Info } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';

import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { PasosRegistro } from '@/componentes/pasos-registro';
import { Alert, AlertDescription } from '@/componentes/ui/alert';
import { Button } from '@/componentes/ui/button';
import {
  cerrarFirebase,
  eliminarCuentaSinVerificar,
  enviarVerificacion,
  usuarioActual,
} from '@/firebase/acceso';
import {
  canjear,
  esCorreoNoVerificado,
  esDemasiadosIntentosApi,
  type EstadoEnvioVerificacion,
  type EstadoNavegacionVerificacion,
} from '@/sesion/acceso-firebase';
import { useSesion } from '@/sesion/proveedor-sesion';
import {
  crearCanalVerificacion,
  emitirMensajeVerificacion,
  esMensajeVerificacionCorreo,
  ESPERA_REENVIO_SEGUNDOS,
  limpiarOrigenRegistro,
  registrarEnvioVerificacion,
} from '@/sesion/verificacion-correo';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeAcceso } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

export const INTERVALO_AUTO_COMPROBACION_MS = 5_000;

const URL_GMAIL = 'https://mail.google.com/';

function leerEstadoNavegacion(estado: unknown): EstadoNavegacionVerificacion {
  const registro = (estado ?? null) as Partial<EstadoNavegacionVerificacion> | null;
  const envio: EstadoEnvioVerificacion =
    registro?.envio === 'enviado' ||
    registro?.envio === 'fallo' ||
    registro?.envio === 'reciente' ||
    registro?.envio === 'limite'
      ? registro.envio
      : 'enviado';
  const ultimoEnvioEn =
    typeof registro?.ultimoEnvioEn === 'number' && Number.isFinite(registro.ultimoEnvioEn)
      ? registro.ultimoEnvioEn
      : null;
  return {
    aceptarTerminos: registro?.aceptarTerminos === true,
    desdeRegistro: registro?.desdeRegistro === true,
    nombreRegistro:
      typeof registro?.nombreRegistro === 'string' ? registro.nombreRegistro : undefined,
    envio,
    ultimoEnvioEn,
  };
}

function calcularEsperaInicial(
  envio: EstadoEnvioVerificacion,
  ultimoEnvioEn: number | null,
): number {
  if (envio === 'fallo') return 0;
  if (envio === 'limite') return Date.now() + ESPERA_REENVIO_SEGUNDOS * 1_000;
  if (ultimoEnvioEn !== null) {
    const vence = ultimoEnvioEn + ESPERA_REENVIO_SEGUNDOS * 1_000;
    return vence > Date.now() ? vence : 0;
  }
  return envio === 'enviado' ? Date.now() + ESPERA_REENVIO_SEGUNDOS * 1_000 : 0;
}

function segundosDesde(esperaHasta: number): number {
  if (esperaHasta <= 0) return 0;
  const restanteMs = esperaHasta - Date.now();
  return restanteMs > 0 ? Math.min(ESPERA_REENVIO_SEGUNDOS, Math.ceil(restanteMs / 1_000)) : 0;
}

function esCuentaGmail(correo: string | null | undefined): boolean {
  return typeof correo === 'string' && correo.trim().toLowerCase().endsWith('@gmail.com');
}

export function VerificarCorreo() {
  const { entrar } = useSesion();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [usuario] = useState(usuarioActual);
  const [inicial] = useState(() => leerEstadoNavegacion(ubicacion.state));
  const [mostrarErrorComprobacion, setMostrarErrorComprobacion] = useState(false);
  const [envioInicialFallido, setEnvioInicialFallido] = useState(inicial.envio === 'fallo');
  const [avisoEsperaLimite, setAvisoEsperaLimite] = useState(inicial.envio === 'limite');
  const [avisoReciente, setAvisoReciente] = useState(inicial.envio === 'reciente');
  const [esperaHasta, setEsperaHasta] = useState(() =>
    calcularEsperaInicial(inicial.envio, inicial.ultimoEnvioEn),
  );
  const [segundosRestantes, setSegundosRestantes] = useState(() => segundosDesde(esperaHasta));
  const t = textos.verificarCorreo;

  const entradoRef = useRef(false);
  const recheckPendienteRef = useRef(false);
  const ultimaComprobacionRef = useRef(0);

  const finalizarEntrada = (datos: Parameters<typeof entrar>[0]) => {
    entradoRef.current = true;
    recheckPendienteRef.current = false;
    entrar(datos);
    emitirMensajeVerificacion({
      tipo: 'sesion_lista',
      origen: inicial.desdeRegistro ? 'registro' : 'acceso',
    });
  };

  const comprobar = useMutation({
    mutationFn: () =>
      usuario
        ? canjear(usuario, true, inicial.aceptarTerminos)
        : Promise.reject(new Error('Sin usuario')),
    onSuccess: finalizarEntrada,
    onSettled: () => {
      if (!entradoRef.current && recheckPendienteRef.current) {
        recheckPendienteRef.current = false;
        setMostrarErrorComprobacion(false);
        queueMicrotask(() => {
          if (!entradoRef.current) mutarComprobarRef.current();
        });
      }
    },
  });

  const reenviar = useMutation({
    mutationFn: async () => {
      if (!usuario) return;
      await enviarVerificacion(usuario);
      return registrarEnvioVerificacion(usuario.uid ?? '');
    },
    onSuccess: (ahora) => {
      setEnvioInicialFallido(false);
      setAvisoEsperaLimite(false);
      setAvisoReciente(false);
      setEsperaHasta((ahora ?? Date.now()) + ESPERA_REENVIO_SEGUNDOS * 1_000);
    },
    onError: (error) => {
      if (esDemasiadosIntentosApi(error)) {
        setAvisoEsperaLimite(true);
        setAvisoReciente(false);
        setEsperaHasta((actual) =>
          actual > Date.now() ? actual : Date.now() + ESPERA_REENVIO_SEGUNDOS * 1_000,
        );
      }
    },
    onSettled: () => {
      if (!entradoRef.current && recheckPendienteRef.current) {
        recheckPendienteRef.current = false;
        setMostrarErrorComprobacion(false);
        queueMicrotask(() => {
          if (!entradoRef.current) mutarComprobarRef.current();
        });
      }
    },
  });

  // D-151 (ajuste 3): recarga justo antes de borrar. Si ya verificó, no borra y entra; si reload()
  // falla, no borra nada y muestra error; si falla deleteUser, cierra Firebase y vuelve a /registro.
  const corregirCorreo = useMutation({
    mutationFn: async () => {
      if (!usuario) throw new Error('Sin usuario');
      await usuario.reload();
      if (usuario.emailVerified) {
        const datos = await canjear(usuario, true, inicial.aceptarTerminos);
        return { tipo: 'entrar' as const, datos };
      }
      try {
        await eliminarCuentaSinVerificar(usuario);
      } catch {
        await cerrarFirebase();
      }
      return { tipo: 'volver-registro' as const };
    },
    onSuccess: (resultado) => {
      if (resultado.tipo === 'entrar') {
        finalizarEntrada(resultado.datos);
        return;
      }
      limpiarOrigenRegistro();
      void navegar('/registro', {
        replace: true,
        state: { nombre: inicial.nombreRegistro ?? usuario?.displayName ?? '' },
      });
    },
  });

  const ocupado = comprobar.isPending || reenviar.isPending || corregirCorreo.isPending;
  const ocupadoRef = useRef(ocupado);
  const mutarComprobarRef = useRef(comprobar.mutate);
  useEffect(() => {
    ocupadoRef.current = ocupado;
    mutarComprobarRef.current = comprobar.mutate;
  }, [comprobar.mutate, ocupado]);

  // Cuenta regresiva de 60 s basada en marca de tiempo para no atrasarse en segundo plano.
  useEffect(() => {
    const actualizar = () => {
      const restantes = segundosDesde(esperaHasta);
      setSegundosRestantes(restantes);
      if (restantes === 0 && esperaHasta > 0) setEsperaHasta(0);
    };
    actualizar();
    if (esperaHasta <= 0) return;
    const intervalo = setInterval(actualizar, 1_000);
    return () => clearInterval(intervalo);
  }, [esperaHasta]);

  // D-81: al volver a la pestaña comprueba sola si ya se verifico el correo, con cooldown de 5 s y
  // en silencio si todavia no esta verificado.
  useEffect(() => {
    if (!usuario) return;
    const comprobarAlVolver = () => {
      if (ocupadoRef.current || entradoRef.current) return;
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

  // D-151 (T10.341, ajuste 2): escucha avisos de /accion-cuenta por BroadcastChannel; comprueba
  // al instante aunque esté en segundo plano y sin esperar 5 s. Si ya había una comprobación en
  // curso, encola otra para no perder el aviso.
  useEffect(() => {
    if (!usuario) return;
    const canal = crearCanalVerificacion();
    if (!canal) return;
    canal.onmessage = (evento: MessageEvent<unknown>) => {
      if (entradoRef.current) return;
      if (!esMensajeVerificacionCorreo(evento.data) || evento.data.tipo !== 'correo_verificado') {
        return;
      }
      if (ocupadoRef.current) {
        recheckPendienteRef.current = true;
        return;
      }
      ultimaComprobacionRef.current = Date.now();
      setMostrarErrorComprobacion(false);
      mutarComprobarRef.current();
    };
    return () => {
      canal.close();
    };
  }, [usuario]);

  if (!usuario) return <Navigate to="/iniciar-sesion" replace />;

  const errorComprobacion =
    comprobar.isError && (mostrarErrorComprobacion || !esCorreoNoVerificado(comprobar.error))
      ? comprobar.error
      : null;
  const errorReenviarRojo =
    reenviar.isError && !esDemasiadosIntentosApi(reenviar.error) ? reenviar.error : null;
  const errorCorregir = corregirCorreo.isError ? corregirCorreo.error : null;
  const error = errorCorregir ?? errorComprobacion ?? errorReenviarRojo;
  const esGmail = esCuentaGmail(usuario.email);

  return (
    <MarcoAcceso
      titulo={t.titulo}
      subtitulo={(envioInicialFallido || avisoEsperaLimite || errorReenviarRojo
        ? t.subtituloSinEnvio
        : t.subtitulo)(usuario.email ?? '')}
      dividido
      contexto={textos.marca.accesoPanel}
      contenidoPortada={<PasosRegistro variante="portada" />}
      contenidoBajoFormulario={<PasosRegistro variante="bajo-formulario" />}
    >
      <div className="grid gap-4">
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.notaMasReciente}</p>

        {error ? (
          <AvisoError
            mensaje={esCorreoNoVerificado(error) ? t.sinVerificar : mensajeDeAcceso(error)}
          />
        ) : envioInicialFallido ? (
          <AvisoError mensaje={t.errorEnvio} />
        ) : avisoEsperaLimite ? (
          <Alert variant="warning" role="status">
            <Clock aria-hidden="true" strokeWidth={1.75} />
            <AlertDescription>{t.esperaReenvio}</AlertDescription>
          </Alert>
        ) : reenviar.isSuccess ? (
          <AvisoExito mensaje={t.reenviado} />
        ) : avisoReciente ? (
          <Alert role="status">
            <Info aria-hidden="true" strokeWidth={1.75} />
            <AlertDescription>{t.yaEnviadoReciente}</AlertDescription>
          </Alert>
        ) : null}

        {esGmail ? (
          <Button asChild variant="outline" className="border-borde-secundario">
            <a href={URL_GMAIL} target="_blank" rel="noopener noreferrer">
              {t.abrirGmail}
              <ExternalLink aria-hidden="true" strokeWidth={1.75} className="size-4" />
            </a>
          </Button>
        ) : null}

        <Button
          type="button"
          disabled={ocupado}
          aria-busy={comprobar.isPending}
          onClick={() => {
            ultimaComprobacionRef.current = Date.now();
            setMostrarErrorComprobacion(true);
            reenviar.reset();
            corregirCorreo.reset();
            comprobar.mutate();
          }}
        >
          {comprobar.isPending ? t.comprobando : t.yaVerifique}
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={ocupado || segundosRestantes > 0}
          aria-busy={reenviar.isPending}
          onClick={() => {
            setMostrarErrorComprobacion(false);
            setEnvioInicialFallido(false);
            setAvisoEsperaLimite(false);
            comprobar.reset();
            corregirCorreo.reset();
            reenviar.mutate();
          }}
        >
          {reenviar.isPending
            ? t.reenviando
            : segundosRestantes > 0
              ? t.reenviarEn(segundosRestantes)
              : t.reenviar}
        </Button>

        {inicial.desdeRegistro ? (
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {t.corregirPregunta}{' '}
            <button
              type="button"
              disabled={ocupado}
              onClick={() => {
                setMostrarErrorComprobacion(false);
                comprobar.reset();
                reenviar.reset();
                corregirCorreo.mutate();
              }}
              className="cursor-pointer font-semibold text-tinta underline underline-offset-4 disabled:opacity-50"
            >
              {corregirCorreo.isPending ? t.corrigiendo : t.corregirAccion}
            </button>
          </p>
        ) : null}

        <Button
          type="button"
          variant="ghost"
          disabled={ocupado}
          onClick={() => {
            limpiarOrigenRegistro();
            void cerrarFirebase().then(() => navegar('/iniciar-sesion', { replace: true }));
          }}
        >
          {t.otraCuenta}
        </Button>
      </div>
    </MarcoAcceso>
  );
}
