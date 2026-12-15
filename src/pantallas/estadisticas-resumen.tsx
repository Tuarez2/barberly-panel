// Tarjeta "Resumen de la semana" de /estadisticas (E5.C, T6.6, IA-12, RN-EST-E, D-85): el ultimo
// resumen LISTO de la barberia. No depende de los filtros: siempre es la semana anterior completa.
// El texto llega de la API ya en texto plano; se muestra como texto, nunca como HTML.
import { Sparkles } from 'lucide-react';

import { useResumenSemanal } from '@/api/estadisticas';
import { Skeleton } from '@/componentes/ui/skeleton';
import { textos } from '@/textos';
import { tipografia } from '@/tema';
import { cn } from '@/utilidades/cn';

import { TarjetaSeccion } from './estadisticas-graficos';
import { etiquetaRango } from './estadisticas-utilidades';

const t = textos.estadisticas;

export function ResumenSemanal() {
  const consulta = useResumenSemanal();
  const resumen = consulta.data;

  let contenido: React.ReactNode;
  if (consulta.isError) {
    contenido = (
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.resumenError}</p>
    );
  } else if (resumen === undefined) {
    contenido = (
      <div className="grid gap-2" aria-hidden="true">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    );
  } else if (resumen === null) {
    contenido = (
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.resumenVacio}</p>
    );
  } else {
    contenido = (
      <>
        <p className={cn(tipografia.cuerpo, 'text-tinta')}>{resumen.texto}</p>
        <div className="border-borde bg-fondo rounded-tarjeta grid gap-1 border p-3">
          <p className={cn(tipografia.etiqueta, 'text-tinta')}>{t.resumenRecomendacion}</p>
          <p className={cn(tipografia.textoChico, 'text-tinta')}>{resumen.recomendacion}</p>
        </div>
        <p
          className={cn(
            tipografia.textoChico,
            'text-texto-secundario inline-flex items-center gap-1.5',
          )}
        >
          {resumen.origen === 'IA' ? <Sparkles aria-hidden="true" className="size-3.5" /> : null}
          {resumen.origen === 'IA' ? t.resumenOrigenIa : t.resumenOrigenPlantilla}
        </p>
      </>
    );
  }

  return (
    <TarjetaSeccion
      id="resumen-semanal"
      data-testid="resumen-semanal"
      titulo={t.resumenTitulo}
      subtitulo={
        resumen
          ? t.resumenSemana(etiquetaRango(resumen.semanaInicio, resumen.semanaFin))
          : undefined
      }
    >
      {contenido}
    </TarjetaSeccion>
  );
}
