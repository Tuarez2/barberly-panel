// /horarios (ADM-05, D-31, D-44, RN-05, RN-24; nodos 18:1365, 18:1424 y 23:2025): grilla semanal con
// una pestaña para la barbería y otra por barbero activo (`?barbero=<id>`, para recargar y enlazar).
import { CalendarX } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';

import { useHorarios } from '@/api/horarios';
import { usePersonal } from '@/api/personal';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/componentes/ui/tabs';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';

import { EditorHorario } from './horarios-editor';
import { CargaHorarios, ErrorHorarios } from './horarios-estados';
import { semanaDesdeFilas } from './horarios-grilla';

const t = textos.horarios;
const PESTANA_BARBERIA = 'barberia';

export function Horarios() {
  const { barberiaId } = useBarberiaActiva();
  const horarios = useHorarios();
  const personal = usePersonal();
  const [parametros, setParametros] = useSearchParams();

  const barberos = (personal.data?.datos ?? []).flatMap((elemento) =>
    elemento.estado === 'ACTIVO' && elemento.barbero
      ? [{ id: elemento.barbero.id, nombre: elemento.barbero.nombreVisible }]
      : [],
  );
  const pedido = parametros.get('barbero');
  const barberoActual = barberos.find((barbero) => barbero.id === pedido) ?? null;
  const pestana = barberoActual?.id ?? PESTANA_BARBERIA;

  const error = horarios.isError ? horarios.error : personal.isError ? personal.error : null;
  const filas = horarios.data;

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
        <Tabs
          value={pestana}
          onValueChange={(valor) =>
            setParametros(valor === PESTANA_BARBERIA ? {} : { barbero: valor })
          }
        >
          <TabsList aria-label={t.pestanas}>
            <TabsTrigger value={PESTANA_BARBERIA}>{t.barberia}</TabsTrigger>
            {barberos.map((barbero) => (
              <TabsTrigger key={barbero.id} value={barbero.id}>
                {barbero.nombre}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={pestana} key={`${barberiaId}-${pestana}`}>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Button asChild variant="outline">
                <Link
                  to={
                    barberoActual
                      ? `/horarios/cierres/nuevo?barbero=${barberoActual.id}`
                      : '/horarios/cierres'
                  }
                >
                  <CalendarX aria-hidden="true" strokeWidth={1.75} />
                  {barberoActual ? textos.cierres.agregarBarbero : textos.cierres.enlaceBarberia}
                </Link>
              </Button>
            </div>
            <EditorHorario
              inicial={semanaDesdeFilas(
                filas.filter((fila) => fila.barberoId === (barberoActual?.id ?? null)),
              )}
              referencia={
                barberoActual
                  ? semanaDesdeFilas(filas.filter((fila) => fila.barberoId === null))
                  : undefined
              }
              barberoId={barberoActual?.id}
            />
          </TabsContent>
        </Tabs>
      ) : null}
    </Pagina>
  );
}
