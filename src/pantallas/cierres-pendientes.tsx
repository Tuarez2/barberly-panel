// Por aprobar (O1, D-80, D-156, T10.362, T10.363): bloqueos de los barberos que esperan al
// propietario. FilaPendiente se reutiliza en /horarios/cierres y en "Te necesita" del Resumen.
// Al aprobar o rechazar: cargando -> check -> pliegue en duracionBase (directo con reducir
// movimiento), manteniendo la fila montada hasta terminar el pliegue y moviendo el foco a la
// siguiente fila o al título del bloque.
import { useQueryClient } from '@tanstack/react-query';
import { Check, Clock3, Loader2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';

import {
  invalidarBloqueos,
  useAprobarBloqueo,
  usePendientes,
  useRechazarBloqueo,
} from '@/api/bloqueos';
import { ErrorApi } from '@/api/cliente';
import type { Bloqueo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/componentes/ui/alert-dialog';
import { Button } from '@/componentes/ui/button';
import { movimiento, tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { etiquetaCierre, rutaEditarCierre, textoErrorCierre } from './cierres-utilidades';

const t = textos.cierres;

function prefiereReducirMovimiento(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function yaResueltoEnOtraPestana(error: unknown): boolean {
  return (
    error instanceof ErrorApi &&
    (error.http === 404 ||
      error.http === 409 ||
      error.codigo === 'NO_ENCONTRADO' ||
      error.codigo === 'TRANSICION_INVALIDA')
  );
}

// Coordina las filas visibles mientras una se pliega tras aprobar/rechazar (D-156, ajuste 4):
// - Mantiene localmente el bloqueo en `salientes` hasta terminar el pliegue aunque la invalidación
//   ya lo haya quitado de `pendientesServidor`.
// - Guarda el ID en `resueltos` para que un refresco concurrente no lo haga reaparecer.
export function useListaPendientesAnimada(pendientesServidor: readonly Bloqueo[]) {
  const [salientes, setSalientes] = useState<Map<string, { bloqueo: Bloqueo; indice: number }>>(
    () => new Map(),
  );
  const [resueltos, setResueltos] = useState<Set<string>>(() => new Set());

  const iniciarSalida = useCallback((bloqueo: Bloqueo, indice: number) => {
    setSalientes((actual) => {
      const siguiente = new Map(actual);
      siguiente.set(bloqueo.id, { bloqueo, indice });
      return siguiente;
    });
  }, []);

  const completarSalida = useCallback((bloqueoId: string) => {
    setResueltos((actual) => {
      const siguiente = new Set(actual);
      siguiente.add(bloqueoId);
      return siguiente;
    });
    setSalientes((actual) => {
      if (!actual.has(bloqueoId)) return actual;
      const siguiente = new Map(actual);
      siguiente.delete(bloqueoId);
      return siguiente;
    });
  }, []);

  const filas = useMemo(() => {
    const base = pendientesServidor.filter((b) => !resueltos.has(b.id));
    const idsBase = new Set(base.map((b) => b.id));
    const extras = [...salientes.values()]
      .filter(({ bloqueo }) => !idsBase.has(bloqueo.id) && !resueltos.has(bloqueo.id))
      .sort((a, b) => a.indice - b.indice);
    if (extras.length === 0) return base;
    const combinadas = [...base];
    for (const extra of extras) {
      const posicion = Math.min(extra.indice, combinadas.length);
      combinadas.splice(posicion, 0, extra.bloqueo);
    }
    return combinadas;
  }, [pendientesServidor, salientes, resueltos]);

  return { filas, iniciarSalida, completarSalida };
}

export interface PropsFilaPendiente {
  bloqueo: Bloqueo;
  barberiaId: string;
  zona: string;
  nombreBarbero: string | null;
  alError: (mensaje: string | null) => void;
  varianteAprobar?: 'default' | 'outline';
  mostrarEditar?: boolean;
  alIniciarSalida?: (bloqueo: Bloqueo) => void;
  alCompletarSalida?: (bloqueoId: string) => void;
}

type FaseSalida = 'activa' | 'confirmada' | 'plegando';
type AccionSalida = 'aprobar' | 'rechazar' | null;

export function FilaPendiente({
  bloqueo,
  barberiaId,
  zona,
  nombreBarbero,
  alError,
  varianteAprobar = 'default',
  mostrarEditar = true,
  alIniciarSalida,
  alCompletarSalida,
}: PropsFilaPendiente) {
  const clienteConsultas = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [errorDialogo, setErrorDialogo] = useState<string | null>(null);
  const [fase, setFase] = useState<FaseSalida>('activa');
  const [accionSalida, setAccionSalida] = useState<AccionSalida>(null);
  const temporizadores = useRef<ReturnType<typeof setTimeout>[]>([]);
  const aprobar = useAprobarBloqueo(barberiaId);
  const rechazar = useRechazarBloqueo(barberiaId);
  const etiqueta = etiquetaCierre(bloqueo.iniciaEn, bloqueo.terminaEn, zona);
  const enSalida = fase !== 'activa';
  const ocupado = aprobar.isPending || rechazar.isPending || enSalida;

  useEffect(() => {
    const lista = temporizadores.current;
    return () => {
      for (const id of lista) clearTimeout(id);
    };
  }, []);

  function iniciarSecuenciaSalida(accion: 'aprobar' | 'rechazar') {
    alIniciarSalida?.(bloqueo);
    if (prefiereReducirMovimiento()) {
      alCompletarSalida?.(bloqueo.id);
      return;
    }
    setAccionSalida(accion);
    setFase('confirmada');
    const t1 = setTimeout(() => {
      setFase('plegando');
      const t2 = setTimeout(() => {
        alCompletarSalida?.(bloqueo.id);
      }, movimiento.duracionBase);
      temporizadores.current.push(t2);
    }, movimiento.duracionRapida);
    temporizadores.current.push(t1);
  }

  function alAprobar() {
    if (ocupado) return;
    alError(null);
    aprobar.mutate(bloqueo.id, {
      onSuccess: () => {
        avisarExito(t.aprobado);
        iniciarSecuenciaSalida('aprobar');
      },
      onError: (e) => {
        alError(textoErrorCierre(e, t.erroresDecision));
        if (yaResueltoEnOtraPestana(e)) {
          void invalidarBloqueos(clienteConsultas, barberiaId);
        }
      },
    });
  }

  function alRechazar() {
    if (ocupado) return;
    setErrorDialogo(null);
    rechazar.mutate(bloqueo.id, {
      onSuccess: () => {
        setAbierto(false);
        avisarExito(t.rechazado);
        iniciarSecuenciaSalida('rechazar');
      },
      onError: (e) => {
        setErrorDialogo(textoErrorCierre(e, t.erroresDecision));
        if (yaResueltoEnOtraPestana(e)) {
          void invalidarBloqueos(clienteConsultas, barberiaId);
        }
      },
    });
  }

  return (
    <li
      data-bloqueo-id={bloqueo.id}
      data-plegando={fase === 'plegando' ? 'true' : undefined}
      className="fila-pendiente-contenedor sin-transicion-reducida"
    >
      <div className="fila-pendiente-interior">
        <div className="flex flex-wrap items-center gap-3 py-3">
          <Clock3
            aria-hidden="true"
            strokeWidth={1.75}
            className="size-5 shrink-0 text-acento-texto"
          />
          <div className="grid min-w-0 flex-1 basis-44">
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{etiqueta}</span>
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {nombreBarbero ?? t.barberoDesconocido} · {bloqueo.motivo ?? t.sinMotivo}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant={varianteAprobar}
              aria-label={t.aprobarDe(etiqueta)}
              disabled={ocupado}
              onClick={alAprobar}
            >
              {aprobar.isPending ? (
                <>
                  <Loader2
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="indicador-espera size-4"
                  />
                  {t.aprobando}
                </>
              ) : enSalida && accionSalida === 'aprobar' ? (
                <>
                  <Check
                    aria-hidden="true"
                    data-testid="check-bloqueo-resuelto"
                    strokeWidth={2}
                    className="size-4 text-exito"
                  />
                  {t.aprobar}
                </>
              ) : (
                t.aprobar
              )}
            </Button>
            <AlertDialog
              open={abierto}
              onOpenChange={(valor) => {
                setAbierto(valor);
                if (!valor) setErrorDialogo(null);
              }}
            >
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  aria-label={t.rechazarDe(etiqueta)}
                  disabled={ocupado}
                >
                  {enSalida && accionSalida === 'rechazar' ? (
                    <>
                      <Check
                        aria-hidden="true"
                        data-testid="check-bloqueo-resuelto"
                        strokeWidth={2}
                        className="size-4 text-exito"
                      />
                      {t.rechazar}
                    </>
                  ) : (
                    t.rechazar
                  )}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t.rechazarTitulo}</AlertDialogTitle>
                  <AlertDialogDescription>
                    {etiqueta}. {t.rechazarDescripcion}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                {errorDialogo ? (
                  <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
                    {errorDialogo}
                  </p>
                ) : null}
                <AlertDialogFooter>
                  <AlertDialogCancel>{t.volver}</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    disabled={rechazar.isPending}
                    onClick={(evento) => {
                      evento.preventDefault();
                      alRechazar();
                    }}
                  >
                    {rechazar.isPending ? t.rechazando : t.rechazarConfirmar}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            {mostrarEditar ? (
              <Button asChild variant="ghost" className="text-tinta underline underline-offset-2">
                <Link
                  to={rutaEditarCierre(bloqueo.id)}
                  state={{ bloqueo }}
                  aria-label={t.editarDe(etiqueta)}
                >
                  {t.editar}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

export function enfocarSiguienteBloqueoOTitulo(
  contenedorLista: HTMLElement | null,
  tituloBloque: HTMLElement | null,
  bloqueoIdSaliente: string,
) {
  const filas = contenedorLista
    ? [...contenedorLista.querySelectorAll<HTMLElement>('[data-bloqueo-id]')]
    : [];
  const restantes = filas.filter((el) => el.dataset.bloqueoId !== bloqueoIdSaliente);
  const indiceSaliente = filas.findIndex((el) => el.dataset.bloqueoId === bloqueoIdSaliente);
  const destinoFila =
    restantes[indiceSaliente] ?? restantes[indiceSaliente - 1] ?? restantes[0] ?? null;
  const boton = destinoFila?.querySelector<HTMLElement>('button:not(:disabled)');
  if (boton) {
    boton.focus();
  } else {
    tituloBloque?.focus();
  }
}

interface Props {
  barberiaId: string;
  zona: string;
  nombreDe: (barberoId: string | null) => string | null;
}

// Sin pendientes (o mientras carga) no se muestra nada: la lista de cierres sigue igual.
export function SeccionPorAprobar({ barberiaId, zona, nombreDe }: Props) {
  const pendientes = usePendientes(barberiaId);
  const [error, setError] = useState<string | null>(null);
  const refLista = useRef<HTMLUListElement | null>(null);
  const refTitulo = useRef<HTMLHeadingElement | null>(null);
  const servidor = pendientes.data?.datos ?? [];
  const { filas, iniciarSalida, completarSalida } = useListaPendientesAnimada(servidor);

  if (filas.length === 0 && !error) return null;

  const totalVisible = Math.max(filas.length, pendientes.data?.total ?? 0);

  return (
    <section
      aria-labelledby="titulo-por-aprobar"
      className="grid gap-2 rounded-chico border-2 border-acento p-4"
    >
      <h2
        id="titulo-por-aprobar"
        ref={refTitulo}
        tabIndex={-1}
        className={cn(tipografia.titulo, 'text-tinta outline-none')}
      >
        {t.porAprobarTitulo} ({totalVisible})
      </h2>
      {filas.length > 0 ? (
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.porAprobarAyuda}</p>
      ) : null}
      {error ? <AvisoError mensaje={error} /> : null}
      {filas.length > 0 ? (
        <ul ref={refLista} aria-label={t.porAprobarLista} className="divide-y divide-borde">
          {filas.map((bloqueo, indice) => (
            <FilaPendiente
              key={bloqueo.id}
              bloqueo={bloqueo}
              barberiaId={barberiaId}
              zona={zona}
              nombreBarbero={nombreDe(bloqueo.barberoId)}
              alError={setError}
              alIniciarSalida={(b) => iniciarSalida(b, indice)}
              alCompletarSalida={(id) => {
                enfocarSiguienteBloqueoOTitulo(refLista.current, refTitulo.current, id);
                completarSalida(id);
              }}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}
