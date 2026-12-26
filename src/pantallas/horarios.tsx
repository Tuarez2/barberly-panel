// /horarios (ADM-05, D-31, D-44, D-155, RN-05, RN-24; nodos 18:1365, 18:1424 y 23:2025):
// grilla semanal con selector "Horario de" ("Toda la barbería" o cada barbero activo, `?barbero=<id>`)
// para evitar pestañas dentro de las pestañas de Mi barbería.
import { CalendarX } from 'lucide-react';
import { useId } from 'react';
import { Link, useSearchParams } from 'react-router';

import { usePendientes } from '@/api/bloqueos';
import { useHorarios } from '@/api/horarios';
import { usePersonal } from '@/api/personal';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/componentes/ui/select';
import { etiquetaContadorNotificaciones } from '@/pantallas/notificaciones-utilidades';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { EditorHorario } from './horarios-editor';
import { CargaHorarios, ErrorHorarios } from './horarios-estados';
import { semanaDesdeFilas } from './horarios-grilla';

const t = textos.horarios;
const VALOR_BARBERIA = 'barberia';

export function Horarios() {
  const { barberiaId } = useBarberiaActiva();
  const horarios = useHorarios();
  const personal = usePersonal();
  const porAprobar = usePendientes(barberiaId).data?.total ?? 0;
  const [parametros, setParametros] = useSearchParams();
  const idSelector = useId();

  const barberos = (personal.data?.datos ?? []).flatMap((elemento) =>
    elemento.estado === 'ACTIVO' && elemento.barbero
      ? [{ id: elemento.barbero.id, nombre: elemento.barbero.nombreVisible }]
      : [],
  );
  const pedido = parametros.get('barbero');
  const barberoActual = barberos.find((barbero) => barbero.id === pedido) ?? null;
  const valorActual = barberoActual?.id ?? VALOR_BARBERIA;

  const error = horarios.isError ? horarios.error : personal.isError ? personal.error : null;
  const filas = horarios.data;

  const mostrarContadorCierres = !barberoActual && porAprobar > 0;
  const accionCierres = (
    <Button asChild variant="outline">
      <Link
        to={
          barberoActual
            ? `/horarios/cierres/nuevo?barbero=${barberoActual.id}`
            : '/horarios/cierres'
        }
      >
        <CalendarX aria-hidden="true" strokeWidth={1.75} />
        <span>{barberoActual ? textos.cierres.agregarBarbero : textos.cierres.enlaceBarberia}</span>
        {mostrarContadorCierres ? (
          <>
            <span className="sr-only">, {textos.panel.porAprobar(porAprobar)}</span>
            <span
              aria-hidden="true"
              className="inline-flex min-w-5 items-center justify-center rounded-total bg-acento px-1.5 text-xs font-semibold text-velo"
            >
              {etiquetaContadorNotificaciones(porAprobar)}
            </span>
          </>
        ) : null}
      </Link>
    </Button>
  );

  return (
    <Pagina titulo={t.titulo} ancho="ancho">
      {horarios.isPending || personal.isPending ? <CargaHorarios /> : null}
      {error ? (
        <ErrorHorarios
          error={error}
          alReintentar={() => {
            if (horarios.isError) void horarios.refetch();
            if (personal.isError) void personal.refetch();
          }}
        />
      ) : null}
      {filas && personal.data && barberiaId ? (
        <div className="grid gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor={idSelector}
              className={cn(tipografia.cuerpoFuerte, 'shrink-0 text-tinta')}
            >
              {t.selectorEtiqueta}
            </label>
            <div className="w-full sm:w-72">
              <Select
                value={valorActual}
                onValueChange={(valor) => {
                  if (valor === valorActual) return;
                  setParametros(valor === VALOR_BARBERIA ? {} : { barbero: valor });
                }}
              >
                <SelectTrigger id={idSelector}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={VALOR_BARBERIA}>{t.todaBarberia}</SelectItem>
                  {barberos.map((barbero) => (
                    <SelectItem key={barbero.id} value={barbero.id}>
                      {barbero.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <EditorHorario
            key={`${barberiaId}-${valorActual}`}
            inicial={semanaDesdeFilas(
              filas.filter((fila) => fila.barberoId === (barberoActual?.id ?? null)),
            )}
            referencia={
              barberoActual
                ? semanaDesdeFilas(filas.filter((fila) => fila.barberoId === null))
                : undefined
            }
            barberoId={barberoActual?.id}
            accionCierres={accionCierres}
          />
        </div>
      ) : null}
    </Pagina>
  );
}
