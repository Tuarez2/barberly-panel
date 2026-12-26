// Lista de barberías cerradas del propietario dentro del plazo de 90 días (E4D.BU, D-153, T10.351).
// Se muestra en /sin-acceso y /elegir-barberia con botón "Reabrir" y la fecha límite.
import { useMutation } from '@tanstack/react-query';
import { RotateCcw, Store } from 'lucide-react';
import { DateTime } from 'luxon';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';

import type { BarberiaCerradaResumen } from '@/api/contrato';
import { reabrirBarberia } from '@/api/propiedad';
import { AvisoError } from '@/componentes/aviso-error';
import { Button } from '@/componentes/ui/button';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.barberiasCerradas;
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

function formatearLimite(iso: string): string {
  const local = DateTime.fromISO(iso, { setZone: true }).setZone('America/Guayaquil');
  if (!local.isValid) return iso;
  return `${local.day} de ${MESES[local.month - 1] ?? ''} de ${local.year}`;
}

interface Props {
  barberias: readonly BarberiaCerradaResumen[];
  className?: string;
}

export function ListaBarberiasCerradas({ barberias, className }: Props) {
  const { recargarPerfil, descartarPerfilPorFallo, guardarMembresia } = useSesion();
  const navegar = useNavigate();
  const [reabriendoId, setReabriendoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bloqueadoRef = useRef(false);

  const mutacion = useMutation({
    mutationFn: (barberiaId: string) => reabrirBarberia(barberiaId),
    onSuccess: async (reabierta) => {
      setError(null);
      toast.success(t.reabiertaOk(reabierta.nombre));
      try {
        const actualizado = await recargarPerfil();
        const membresia = actualizado.membresias.find(
          (m) => m.rol === 'PROPIETARIO' && m.barberia.id === reabierta.id,
        );
        if (membresia) guardarMembresia(membresia.id);
        void navegar('/resumen', { replace: true });
      } catch (err) {
        // La barberia ya se reabrio: salir y mostrar recarga con "Reintentar" sin invitar a repetir.
        descartarPerfilPorFallo(err);
        void navegar('/', { replace: true });
      }
    },
    onError: (err) => {
      setError(mensajeDeError(err));
    },
    onSettled: () => {
      bloqueadoRef.current = false;
      setReabriendoId(null);
    },
  });

  if (barberias.length === 0) return null;

  return (
    <section
      aria-label={t.titulo}
      className={cn('grid gap-3 rounded-tarjeta border border-borde bg-fondo p-4', className)}
    >
      <div className="grid gap-0.5">
        <h2 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.titulo}</h2>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.subtitulo}</p>
      </div>

      {error ? <AvisoError mensaje={error} /> : null}

      <ul className="grid gap-2">
        {barberias.map((barberia) => {
          const ocupada = reabriendoId === barberia.id;
          return (
            <li
              key={barberia.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-chico border border-borde bg-superficie px-3.5 py-3"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <Store
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="mt-0.5 size-4 shrink-0 text-texto-secundario"
                />
                <div className="grid min-w-0 gap-0.5">
                  <span className={cn(tipografia.cuerpoFuerte, 'truncate text-tinta')}>
                    {barberia.nombre}
                  </span>
                  <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {t.reabrirHasta(formatearLimite(barberia.reabrirHastaEn))}
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={mutacion.isPending}
                aria-busy={ocupada}
                onClick={() => {
                  if (bloqueadoRef.current || mutacion.isPending) return;
                  bloqueadoRef.current = true;
                  setReabriendoId(barberia.id);
                  mutacion.mutate(barberia.id);
                }}
              >
                <RotateCcw aria-hidden="true" strokeWidth={1.75} className="size-3.5" />
                {ocupada ? t.reabriendo : t.botonReabrir}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
