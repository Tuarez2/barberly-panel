// Fila de un cierre (nodo 23:2063, FilaBloqueo): ícono CalendarOff (toda la barbería) o UserX (un
// barbero), fecha u horas, motivo, Editar (D-80), "Pendiente de aprobación" si aplica y Quitar con
// AlertDialog (AGE-08).
import { CalendarOff, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { useQuitarBloqueo } from '@/api/bloqueos';
import type { Bloqueo } from '@/api/contrato';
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
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { etiquetaCierre, rutaEditarCierre, textoErrorCierre } from './cierres-utilidades';

const t = textos.cierres;

interface Props {
  bloqueo: Bloqueo;
  barberiaId: string;
  zona: string;
  // Nombre del barbero (bloqueos con barberoId); nulo si aún no se conoce.
  nombreBarbero: string | null;
  alQuitar: () => void;
}

export function FilaCierre({ bloqueo, barberiaId, zona, nombreBarbero, alQuitar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const quitar = useQuitarBloqueo(barberiaId);
  const etiqueta = etiquetaCierre(bloqueo.iniciaEn, bloqueo.terminaEn, zona);
  const deBarbero = bloqueo.barberoId !== null;
  const Icono = deBarbero ? UserX : CalendarOff;
  const quien = deBarbero ? (nombreBarbero ?? t.barberoDesconocido) : t.toda;

  function confirmar() {
    setError(null);
    quitar.mutate(bloqueo.id, {
      onSuccess: () => {
        setAbierto(false);
        avisarExito(t.quitado);
        alQuitar();
      },
      onError: (e) => setError(textoErrorCierre(e, t.errores)),
    });
  }

  return (
    <li className="flex items-center gap-3 py-3">
      <Icono
        role="img"
        aria-label={deBarbero ? t.iconoBarbero : t.iconoBarberia}
        strokeWidth={1.75}
        className="size-6 shrink-0 text-texto-secundario"
      />
      <div className="grid min-w-0 flex-1">
        <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{etiqueta}</span>
        <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
          {bloqueo.motivo ?? t.sinMotivo} · {quien}
        </span>
        {bloqueo.estado === 'PENDIENTE' ? (
          <Badge variant="acento" className="mt-1 justify-self-start">
            {t.pendiente}
          </Badge>
        ) : null}
      </div>
      <Button asChild variant="ghost" className="text-tinta underline underline-offset-2">
        <Link
          to={rutaEditarCierre(bloqueo.id)}
          state={{ bloqueo }}
          aria-label={t.editarDe(etiqueta)}
        >
          {t.editar}
        </Link>
      </Button>
      <AlertDialog
        open={abierto}
        onOpenChange={(valor) => {
          setAbierto(valor);
          if (!valor) setError(null);
        }}
      >
        <AlertDialogTrigger asChild>
          <Button variant="ghost" aria-label={t.quitarDe(etiqueta)} className="text-error">
            {t.quitar}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.quitarTitulo}</AlertDialogTitle>
            <AlertDialogDescription>
              {etiqueta}. {t.quitarDescripcion}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error ? (
            <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
              {error}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel>{t.volver}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={quitar.isPending}
              onClick={(evento) => {
                evento.preventDefault();
                confirmar();
              }}
            >
              {quitar.isPending ? t.quitando : t.quitarConfirmar}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}
