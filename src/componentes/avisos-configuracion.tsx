import { CircleCheck, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';

import type { ConfiguracionBarberia, PasoConfiguracion, Suscripcion } from '@/api/contrato';
import { useConfiguracion } from '@/api/panel';
import { destinoPaso } from '@/pantallas/configuracion-pasos';
import { almacenPublicacion } from '@/sesion/almacen-barberia-activa';
import { textos } from '@/textos';

import { Button } from './ui/button';

const t = textos.configuracion;

export function AvisosConfiguracion({
  barberiaId,
  consultarSuscripcion,
}: {
  barberiaId: string;
  consultarSuscripcion: () => Promise<{ data: Suscripcion | undefined; isError: boolean }>;
}) {
  const { data } = useConfiguracion(30_000);
  const anterior = useRef<ConfiguracionBarberia | undefined>(undefined);
  const [aviso, setAviso] = useState<
    { vigencia: 'vigente' | 'suspendida' | 'desconocida' } | PasoConfiguracion
  >();

  useEffect(() => {
    if (!data) return;
    let vigente = true;
    queueMicrotask(() => {
      if (!vigente) return;
      const previa = anterior.current;
      anterior.current = data;
      const marca = almacenPublicacion.leer(barberiaId);
      if (data.publicada) {
        if (marca === 'sin-publicar') {
          void consultarSuscripcion().then(async (consulta) => {
            const avisar = await almacenPublicacion.marcarAvisada(barberiaId, () => vigente);
            if (!avisar || !vigente) return;
            const suscripcion = consulta.isError ? undefined : consulta.data;
            const vencida = suscripcion && Date.parse(suscripcion.graciaVenceEn) <= Date.now();
            setAviso({
              vigencia:
                suscripcion?.estado === 'SUSPENDIDA' || vencida
                  ? 'suspendida'
                  : suscripcion
                    ? 'vigente'
                    : 'desconocida',
            });
          });
        } else if (marca !== 'vista') {
          almacenPublicacion.guardar(barberiaId, 'vista');
        }
      } else {
        if (!marca) almacenPublicacion.guardar(barberiaId, 'sin-publicar');
        const siguiente = data.pasos.find((paso) => paso.requerido && !paso.completo);
        const completoUnPaso = previa?.pasos.some(
          (paso) =>
            !paso.completo &&
            paso.requerido &&
            data.pasos.some((actual) => actual.codigo === paso.codigo && actual.completo),
        );
        if (completoUnPaso || previa?.publicada) setAviso(siguiente);
      }
    });
    return () => {
      vigente = false;
    };
  }, [barberiaId, consultarSuscripcion, data]);

  if (!aviso || !data) return null;
  const cerrar = () => setAviso(undefined);
  if ('codigo' in aviso) {
    return (
      <div className="sticky top-20 z-20 mb-4 flex items-center gap-2 rounded-tarjeta border border-borde bg-superficie px-4 py-3 md:top-4">
        <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-exito" />
        <span role="status" className="sr-only">
          {t.siguiente(t.pasos[aviso.codigo].titulo)}
        </span>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-auto min-h-9 min-w-0 shrink py-1 whitespace-normal"
        >
          <Link to={destinoPaso(aviso) ?? '/configurar'} onClick={cerrar}>
            {t.siguiente(t.pasos[aviso.codigo].titulo)}
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t.cerrarAviso}
          onClick={cerrar}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const pausada = !data.visibleParaClientes;
  const suspendida = aviso.vigencia === 'suspendida';
  const aceptaReservas = !pausada && aviso.vigencia === 'vigente';
  const detalle = suspendida
    ? pausada
      ? t.publicadaPausaYSuspension
      : t.publicadaSuspendida
    : pausada
      ? t.publicadaEnPausa
      : aceptaReservas
        ? t.publicadaDetalle
        : undefined;
  return (
    <aside className="sticky top-20 z-20 mb-4 flex flex-wrap items-start gap-3 rounded-tarjeta border border-exito bg-superficie p-4 md:top-4 motion-safe:animate-[acceso-subir_var(--duracion-lenta)_var(--curva-salida)_both]">
      <CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-exito" />
      <div role="status" className="min-w-0 flex-1 basis-48">
        <p className="cuerpo-fuerte text-tinta">
          {pausada || suspendida ? t.listaParaPublicar : t.publicada}
        </p>
        {detalle ? <p className="texto-chico text-texto-secundario">{detalle}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/barberia#enlace-qr" onClick={cerrar}>
            {t.verEnlace}
          </Link>
        </Button>
        <Button asChild variant="outline" size="sm">
          <Link to="/resumen" onClick={cerrar}>
            {t.irResumen}
          </Link>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t.cerrarAviso}
          onClick={cerrar}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}
