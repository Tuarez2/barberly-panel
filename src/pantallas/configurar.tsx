// Ruta /configurar (PNL-03, ADM-13): los 7 pasos en orden, con estado en texto y su botón.
import { Circle, CircleCheck } from 'lucide-react';
import { Link } from 'react-router';

import { useConfiguracion } from '@/api/panel';
import { BarraProgreso } from '@/componentes/barra-progreso';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { DESTINO_PASO } from './configuracion-pasos';

const t = textos.configuracion;

export function Configurar() {
  const consulta = useConfiguracion();
  const { data } = consulta;

  return (
    <Pagina titulo={t.titulo}>
      {consulta.isPending ? (
        <div className="grid gap-3" aria-hidden="true">
          <Skeleton className="h-2 w-full" />
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : consulta.isError || !data ? (
        <EstadoError
          mensaje={t.error}
          textoReintentar={t.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      ) : (
        <>
          <div className="grid gap-2">
            <p className={cn(tipografia.cuerpo, 'text-tinta')}>
              {t.progreso(data.progreso.completos, data.progreso.total)}
            </p>
            <BarraProgreso
              valor={data.progreso.completos}
              total={data.progreso.total}
              etiqueta={t.progresoEtiqueta}
            />
          </div>
          <ol aria-label={t.lista} className="grid gap-3">
            {data.pasos.map((paso) => {
              const texto = t.pasos[paso.codigo];
              const { ruta, Icono } = DESTINO_PASO[paso.codigo];
              const Estado = paso.completo ? CircleCheck : Circle;
              return (
                <li
                  key={paso.codigo}
                  data-testid={`paso-${paso.codigo}`}
                  className="flex flex-wrap items-center gap-3 rounded-tarjeta border border-borde bg-superficie p-4"
                >
                  <Icono
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className="size-6 shrink-0 text-primario"
                  />
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{texto.titulo}</h2>
                      <Badge variant={paso.requerido ? 'acento' : 'neutra'}>
                        {paso.requerido ? t.requerido : t.opcional}
                      </Badge>
                    </div>
                    <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {texto.linea}
                      {paso.cantidad !== undefined && paso.cantidad > 0
                        ? ` ${t.cantidad(paso.codigo, paso.cantidad)}.`
                        : ''}
                    </p>
                  </div>
                  <span
                    className={cn(
                      tipografia.textoChico,
                      'flex items-center gap-1 font-semibold',
                      paso.completo ? 'text-exito' : 'text-texto-secundario',
                    )}
                  >
                    <Estado aria-hidden="true" strokeWidth={1.75} className="size-4" />
                    {paso.completo ? t.hecho : t.pendiente}
                  </span>
                  <Button asChild variant={paso.completo ? 'outline' : 'default'}>
                    <Link to={ruta}>{texto.boton}</Link>
                  </Button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Pagina>
  );
}
