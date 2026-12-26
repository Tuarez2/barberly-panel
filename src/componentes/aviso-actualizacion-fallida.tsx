// Aviso discreto cuando falla una actualización en segundo plano conservando los datos visibles
// (D-156, T10.362): distingue sin conexión vs fallo del servidor y desaparece al recuperarse.
import { CircleAlert, WifiOff } from 'lucide-react';

import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import {
  horaDeDatos,
  type MotivoFalloActualizacion,
} from '@/utilidades/usar-actualizacion-visible';

interface Props {
  motivo: MotivoFalloActualizacion;
  actualizadoEn: number;
  zonaHoraria?: string;
}

export function AvisoActualizacionFallida({ motivo, actualizadoEn, zonaHoraria }: Props) {
  const hora = horaDeDatos(actualizadoEn, zonaHoraria);
  const mensaje =
    motivo === 'sin_conexion'
      ? textos.panel.sinConexionDatos(hora)
      : textos.panel.errorActualizarDatos(hora);
  const Icono = motivo === 'sin_conexion' ? WifiOff : CircleAlert;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="aviso-actualizacion-fallida"
      className="flex items-center gap-2 rounded-chico border border-borde bg-superficie px-3 py-2 text-texto-secundario"
    >
      <Icono aria-hidden="true" strokeWidth={1.75} className="size-4 shrink-0 text-aviso" />
      <span className={cn(tipografia.textoChico, 'tabular-nums')}>{mensaje}</span>
    </div>
  );
}
