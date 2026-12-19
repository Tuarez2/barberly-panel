// Marcar ausente (AGE-05, D-105): el cierre no se puede deshacer, así que antes se confirma en el
// AlertDialog del panel. El botón nombra la acción, el error se ve dentro del diálogo y el botón no
// admite un segundo envío mientras la solicitud sigue en curso.
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { invalidarAgenda, useCambiarEstadoCita } from '@/api/citas';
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
import { textos } from '@/textos';

import { codigoError, textoError } from './cita-utilidades';

const t = textos.cita;

interface Props {
  barberiaId: string;
  citaId: string;
  cliente: string;
  alTerminar: () => void;
}

export function MarcarAusenteCita({ barberiaId, citaId, cliente, alTerminar }: Props) {
  const clienteConsultas = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ausente = useCambiarEstadoCita(barberiaId);
  // Freno síncrono contra el doble toque: isPending llega un render tarde.
  const enviando = useRef(false);

  function confirmar() {
    if (enviando.current) return;
    enviando.current = true;
    setError(null);
    ausente.mutate(
      { citaId, entrada: { estado: 'AUSENTE' } },
      {
        onSettled: () => {
          enviando.current = false;
        },
        onSuccess: () => {
          setAbierto(false);
          avisarExito(t.ausenteHecho);
          alTerminar();
        },
        onError: (e) => {
          setError(textoError(e));
          // Si la cita cambió por otro lado, se recargan los datos para mostrar el estado real.
          if (codigoError(e) === 'TRANSICION_INVALIDA') {
            void invalidarAgenda(clienteConsultas, barberiaId);
          }
        },
      },
    );
  }

  return (
    <AlertDialog
      open={abierto}
      onOpenChange={(valor) => {
        if (ausente.isPending) return;
        setAbierto(valor);
        if (!valor) setError(null);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline">{t.ausente}</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.ausenteTitulo}</AlertDialogTitle>
          <AlertDialogDescription>{t.ausenteDescripcion(cliente)}</AlertDialogDescription>
        </AlertDialogHeader>
        {error ? (
          <p role="alert" className="texto-chico text-error">
            {error}
          </p>
        ) : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={ausente.isPending}>{t.volver}</AlertDialogCancel>
          <AlertDialogAction
            variant="default"
            disabled={ausente.isPending}
            onClick={(e) => {
              e.preventDefault();
              confirmar();
            }}
          >
            {ausente.isPending ? t.marcandoAusente : t.ausente}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
