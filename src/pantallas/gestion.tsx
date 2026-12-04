// /gestion (nodos 17:1233 y 23:2147, D-07): estado de publicacion de la barberia activa, con el valor
// guardado de `publicada` de GET /barberias/:id (sin la causa, ADM-13 queda fuera), y los enlaces a
// sus datos, servicios y horarios.
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';

import type { DetalleBarberia } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { AvisoError } from '@/componentes/aviso-error';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.gestion;

const SECCIONES = [
  { ruta: '/gestion/datos', titulo: t.datos, detalle: t.datosDetalle },
  { ruta: '/gestion/servicios', titulo: t.servicios, detalle: t.serviciosDetalle },
  { ruta: '/gestion/horarios', titulo: t.horarios, detalle: t.horariosDetalle },
  { ruta: '/gestion/personal', titulo: t.personal, detalle: t.personalDetalle },
  { ruta: '/gestion/resenas', titulo: t.resenas, detalle: t.resenasDetalle },
];

export function CargaGestion() {
  return (
    <p className={cn(tipografia.cuerpo, 'text-texto-secundario')} role="status">
      {t.cargando}
    </p>
  );
}

export function ErrorGestion({
  error,
  alReintentar,
}: {
  error: unknown;
  alReintentar: () => void;
}) {
  return (
    <div className="grid justify-items-start gap-4">
      <AvisoError mensaje={`${t.errorCarga} ${mensajeDeError(error)}`} />
      <Button type="button" variant="outline" onClick={alReintentar}>
        {t.reintentar}
      </Button>
    </div>
  );
}

function EstadoPublicacion({ barberia }: { barberia: DetalleBarberia }) {
  // Solo llega a los miembros ACTIVO (D-32); sin el dato no se afirma nada.
  if (barberia.publicada === undefined) return null;
  const publicada = barberia.publicada;
  return (
    <section
      aria-label={publicada ? t.publicada : t.noPublicada}
      className="rounded-tarjeta border border-borde bg-superficie px-5 py-4"
    >
      <p className={cn(tipografia.cuerpoFuerte, publicada ? 'text-exito' : 'text-aviso')}>
        {publicada ? t.publicada : t.noPublicada}
      </p>
      <p className={cn(tipografia.textoChico, 'mt-1 text-texto-secundario')}>
        {publicada ? t.publicadaMensaje : t.noPublicadaMensaje}
      </p>
    </section>
  );
}

export function Gestion() {
  const consulta = useBarberiaGestion();

  return (
    <div className="grid gap-6">
      <h1 className={cn(tipografia.tituloGrande, 'text-tinta')}>{t.titulo}</h1>
      {consulta.isPending ? <CargaGestion /> : null}
      {consulta.isError ? (
        <ErrorGestion error={consulta.error} alReintentar={() => void consulta.refetch()} />
      ) : null}
      {consulta.data ? <EstadoPublicacion barberia={consulta.data} /> : null}
      <nav aria-label={t.titulo}>
        <ul className="divide-y divide-borde border-y border-borde">
          {SECCIONES.map(({ ruta, titulo, detalle }) => (
            <li key={ruta}>
              <Link
                to={ruta}
                className="flex items-center justify-between gap-4 px-1 py-4 transition-colors hover:bg-superficie"
              >
                <span>
                  <span className={cn(tipografia.cuerpo, 'block text-tinta')}>{titulo}</span>
                  <span className={cn(tipografia.textoChico, 'block text-texto-secundario')}>
                    {detalle}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="size-5 text-texto-secundario"
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
