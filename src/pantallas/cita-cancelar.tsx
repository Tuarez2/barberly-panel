// Cancelar cita (ADM-09, AGE-05, RN-14, RN-17): AlertDialog que pide el motivo (obligatorio, 1 a 200).
import { useState } from 'react';

import { useCancelarCita } from '@/api/citas';
import { MAXIMO_MOTIVO_CANCELACION } from '@/api/contrato';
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
import { Textarea } from '@/componentes/ui/textarea';
import { textos } from '@/textos';

import { textoError } from './cita-utilidades';

const t = textos.cita;

interface Props {
  barberiaId: string;
  citaId: string;
  alTerminar: () => void;
  alFallar: (error: unknown) => void;
}

export function CancelarCita({ barberiaId, citaId, alTerminar, alFallar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [vacio, setVacio] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelar = useCancelarCita(barberiaId);

  function confirmar() {
    const limpio = motivo.trim();
    if (limpio === '') {
      setVacio(true);
      return;
    }
    cancelar.mutate(
      { citaId, entrada: { motivo: limpio } },
      {
        onSuccess: () => {
          setAbierto(false);
          avisarExito(t.canceladaHecha);
          alTerminar();
        },
        onError: (e) => {
          setError(textoError(e));
          alFallar(e);
        },
      },
    );
  }

  return (
    <AlertDialog open={abierto} onOpenChange={setAbierto}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="w-full border-error/60 text-error hover:bg-error/10">
          {t.cancelar}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.cancelarTitulo}</AlertDialogTitle>
          <AlertDialogDescription>{t.cancelarDescripcion}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-1">
          <label htmlFor="motivo-cancelacion" className="cuerpo-fuerte text-tinta">
            {t.motivo}
          </label>
          <Textarea
            id="motivo-cancelacion"
            value={motivo}
            maxLength={MAXIMO_MOTIVO_CANCELACION}
            aria-invalid={vacio}
            aria-describedby={vacio ? 'motivo-cancelacion-error' : undefined}
            onChange={(e) => {
              setMotivo(e.target.value);
              setVacio(false);
            }}
          />
          {vacio ? (
            <p id="motivo-cancelacion-error" role="alert" className="texto-chico text-error">
              {t.motivoObligatorio}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="texto-chico text-error">
              {error}
            </p>
          ) : null}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>{t.volver}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={cancelar.isPending}
            onClick={(e) => {
              e.preventDefault();
              confirmar();
            }}
          >
            {t.confirmarCancelar}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
