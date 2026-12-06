// Guardado de la grilla de Horarios (ADM-05, RN-24, D-44): primero PUT ?simular=true; si hay citas
// afectadas pide confirmar en un diálogo (18:1424) y recién entonces hace el PUT real. Nada se
// cancela solo: cada cita lleva a su detalle para reasignarla o cancelarla.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { claveBarberia } from '@/api/barberias';
import type { CitaAfectada, DiaHorario } from '@/api/contrato';
import { useGuardarHorarios } from '@/api/horarios';
import { invalidarPanel } from '@/api/panel';
import { avisarExito } from '@/componentes/avisos';
import { Button } from '@/componentes/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

import { ListaCitasAfectadas } from './horarios-citas';

const t = textos.horarios;

interface Pendiente {
  horarios: DiaHorario[];
  citas: CitaAfectada[];
}

export function useGuardadoGrilla(barberoId: string | undefined, alGuardar: () => void) {
  const { barberiaId } = useBarberiaActiva();
  const cliente = useQueryClient();
  const mutacion = useGuardarHorarios();
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [informativas, setInformativas] = useState<CitaAfectada[]>([]);
  const [ocupado, setOcupado] = useState(false);

  async function guardarReal(horarios: DiaHorario[]) {
    const resultado = await mutacion.mutateAsync({ horarios, barberoId });
    if (barberiaId) {
      // `publicada` puede cambiar con el horario general (D-07).
      await Promise.all([
        invalidarPanel(cliente, barberiaId),
        cliente.invalidateQueries({ queryKey: claveBarberia(barberiaId), exact: true }),
      ]);
    }
    avisarExito(t.guardado);
    setInformativas(resultado.citasAfectadas);
    alGuardar();
  }

  async function ejecutar(accion: () => Promise<void>) {
    setError(null);
    setOcupado(true);
    try {
      await accion();
    } catch (fallo) {
      setError(mensajeDeError(fallo));
      setPendiente(null);
    } finally {
      setOcupado(false);
    }
  }

  const guardar = (horarios: DiaHorario[]) =>
    ejecutar(async () => {
      setInformativas([]);
      const simulado = await mutacion.mutateAsync({ horarios, barberoId, simular: true });
      if (simulado.citasAfectadas.length > 0) {
        setPendiente({ horarios, citas: simulado.citasAfectadas });
        return;
      }
      await guardarReal(horarios);
    });

  const confirmar = () => {
    if (!pendiente) return Promise.resolve();
    const { horarios } = pendiente;
    return ejecutar(async () => {
      await guardarReal(horarios);
      setPendiente(null);
    });
  };

  return {
    guardar,
    confirmar,
    cancelar: () => setPendiente(null),
    pendiente,
    error,
    informativas,
    ocupado,
  };
}

interface DialogoProps {
  citas: CitaAfectada[] | null;
  guardando: boolean;
  alConfirmar: () => void;
  alVolver: () => void;
}

export function DialogoCitasAfectadas({ citas, guardando, alConfirmar, alVolver }: DialogoProps) {
  return (
    <Dialog open={citas !== null} onOpenChange={(abierto) => (abierto ? undefined : alVolver())}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t.afectadas}</DialogTitle>
          <DialogDescription>
            {t.afectadasPregunta}. {t.afectadasMensaje}
          </DialogDescription>
        </DialogHeader>
        {citas ? <ListaCitasAfectadas citas={citas} /> : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={alVolver} disabled={guardando}>
            {t.volver}
          </Button>
          <Button type="button" onClick={alConfirmar} disabled={guardando}>
            {t.guardarIgual}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
