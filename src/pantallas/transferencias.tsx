// Ruta /transferencias (E4D.BU, D-153, T10.351): solicitudes de transferencia recibidas por la
// cuenta actual. Accesible aunque no sea propietario y también si ya tiene otra barbería.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, Store } from 'lucide-react';
import { DateTime } from 'luxon';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import type { TransferenciaRecibida } from '@/api/contrato';
import {
  aceptarTransferencia,
  claveMisTransferencias,
  rechazarTransferencia,
  useMisTransferencias,
} from '@/api/propiedad';
import { AvisoError } from '@/componentes/aviso-error';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { DialogoReautenticacion } from '@/componentes/dialogo-reautenticacion';
import { EstadoError } from '@/componentes/estado-error';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import {
  limpiarDestinoTransferencias,
  limpiarOrigenRegistro,
  marcarAvisoTransferenciaAceptada,
} from '@/sesion/verificacion-correo';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.transferenciasRecibidas;
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function formatearFecha(iso: string): string {
  const local = DateTime.fromISO(iso, { setZone: true }).setZone('America/Guayaquil');
  if (!local.isValid) return iso;
  return `${local.day} de ${MESES[local.month - 1] ?? ''} de ${local.year}`;
}

export function TransferenciasRecibidas() {
  const { perfil, esPropietario, recargarPerfil, descartarPerfilPorFallo, guardarMembresia } =
    useSesion();
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const consulta = useMisTransferencias(true);

  const [paraAceptar, setParaAceptar] = useState<TransferenciaRecibida | null>(null);
  const [rechazandoId, setRechazandoId] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const bloqueadoRechazoRef = useRef(false);

  useEffect(() => {
    limpiarDestinoTransferencias();
    limpiarOrigenRegistro();
  }, []);

  const mutacionRechazar = useMutation({
    mutationFn: (id: string) => rechazarTransferencia(id),
    onSuccess: async () => {
      setErrorAccion(null);
      toast.success(t.rechazadaOk);
      await cliente.invalidateQueries({ queryKey: claveMisTransferencias });
    },
    onError: (error) => {
      setErrorAccion(mensajeDeError(error));
    },
    onSettled: () => {
      bloqueadoRechazoRef.current = false;
      setRechazandoId(null);
    },
  });

  const metodoAcceso = perfil ? almacenSesion.metodoAcceso(perfil.id) : null;
  const correo = perfil?.correo ?? '';

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
      {consulta.isPending ? (
        <div role="status" aria-label={t.cargando} className="grid gap-3">
          <Skeleton className="h-32 w-full" />
        </div>
      ) : consulta.isError ? (
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(consulta.error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      ) : consulta.data.length === 0 ? (
        <div className="grid gap-4 rounded-tarjeta border border-borde bg-fondo p-5">
          <div className="grid gap-1">
            <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.vaciaTitulo}</h2>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.vaciaDescripcion}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link to={esPropietario ? '/resumen' : '/sin-acceso'}>{t.irInicio}</Link>
            </Button>
            <BotonCerrarSesion variante="outline" />
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          {errorAccion ? <AvisoError mensaje={errorAccion} /> : null}

          <ul className="grid gap-3">
            {consulta.data.map((solicitud) => {
              const rechazandoEsta = rechazandoId === solicitud.id;
              return (
                <li
                  key={solicitud.id}
                  className="grid gap-3 rounded-tarjeta border border-borde bg-fondo p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-total bg-superficie text-primario">
                      <Store aria-hidden="true" strokeWidth={1.75} className="size-4" />
                    </span>
                    <div className="grid min-w-0 gap-0.5">
                      <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>
                        {solicitud.barberia.nombre}
                      </h2>
                      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                        {t.deQuien(solicitud.transferidaPor.nombre)} ·{' '}
                        {t.venceEl(formatearFecha(solicitud.venceEn))}
                      </p>
                    </div>
                  </div>

                  <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {t.queCambia}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={mutacionRechazar.isPending}
                      onClick={() => {
                        setErrorAccion(null);
                        setParaAceptar(solicitud);
                      }}
                    >
                      <ArrowRightLeft aria-hidden="true" strokeWidth={1.75} className="size-4" />
                      {t.botonAceptar}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={mutacionRechazar.isPending}
                      aria-busy={rechazandoEsta}
                      onClick={() => {
                        if (bloqueadoRechazoRef.current || mutacionRechazar.isPending) return;
                        bloqueadoRechazoRef.current = true;
                        setRechazandoId(solicitud.id);
                        mutacionRechazar.mutate(solicitud.id);
                      }}
                    >
                      {rechazandoEsta ? t.rechazando : t.botonRechazar}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap gap-2">
            {esPropietario ? (
              <Button asChild variant="outline">
                <Link to="/resumen">{t.irInicio}</Link>
              </Button>
            ) : null}
            <BotonCerrarSesion variante="outline" />
          </div>
        </div>
      )}

      {paraAceptar ? (
        <DialogoReautenticacion
          abierto={paraAceptar !== null}
          alCambiarAbierto={(siguiente) => {
            if (!siguiente) setParaAceptar(null);
          }}
          titulo={t.dialogoTitulo(paraAceptar.barberia.nombre)}
          descripcion={t.dialogoDescripcion}
          correo={correo}
          metodoAcceso={metodoAcceso}
          varianteBoton="default"
          etiquetaBotonCorreo={t.dialogoBotonCorreo}
          etiquetaBotonGoogle={t.dialogoBotonGoogle}
          etiquetaCargando={t.dialogoCargando}
          alConfirmar={async (sesionFirebase) => {
            const aceptada = await aceptarTransferencia(paraAceptar.id, {
              idToken: sesionFirebase.idToken,
            });
            marcarAvisoTransferenciaAceptada(aceptada.barberia.id, aceptada.barberia.nombre);
            guardarMembresia(aceptada.membresiaId);
            toast.success(t.aceptadaOk(aceptada.barberia.nombre));
            void cliente.invalidateQueries({ queryKey: claveMisTransferencias });
            try {
              await recargarPerfil();
              void navegar('/resumen', { replace: true });
            } catch (error) {
              // La transferencia ya se acepto: salir y mostrar recarga con "Reintentar".
              descartarPerfilPorFallo(error);
              void navegar('/', { replace: true });
            }
          }}
        />
      ) : null}
    </MarcoAcceso>
  );
}
