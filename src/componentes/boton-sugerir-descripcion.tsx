// Boton "Sugerir descripcion" para formularios de servicio y barberia (E4B.M, T8.49, D-77, I1):
// pide una propuesta a la API con plazo maximo de 8 s, rellena el campo para que el propietario
// edite antes de guardar y nunca bloquea ni guarda por su cuenta.
import { Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSuscripcion } from '@/api/suscripcion';
import { DisponibleEnPro } from '@/pantallas/suscripcion';
import { ErrorApi } from '@/api/cliente';
import { TIEMPO_MAXIMO_SUGERENCIA_IA_MS } from '@/api/servicios';
import { Button } from '@/componentes/ui/button';
import { textos } from '@/textos';

interface Props {
  // Devuelve la descripcion sugerida o null si falta un dato previo (p. ej. nombre del servicio).
  alPedir: (senal: AbortSignal) => Promise<string | null>;
  alSugerir: (descripcion: string) => void;
  alAviso?: (mensaje: string | null) => void;
  deshabilitado?: boolean;
}

export function BotonSugerirDescripcion({
  alPedir,
  alSugerir,
  alAviso,
  deshabilitado = false,
}: Props) {
  const plan = useSuscripcion(useBarberiaActiva().barberiaId);
  const [cargando, setCargando] = useState(false);
  const controladorRef = useRef<AbortController | null>(null);
  const temporizadorRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const limpiar = () => {
    if (temporizadorRef.current) {
      clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
    if (controladorRef.current) {
      controladorRef.current.abort();
      controladorRef.current = null;
    }
  };

  useEffect(() => () => limpiar(), []);

  const pedir = async () => {
    if (cargando || deshabilitado) return;
    limpiar();
    alAviso?.(null);
    const controlador = new AbortController();
    controladorRef.current = controlador;
    setCargando(true);
    // D-77: si tarda mas de 8 s, se cancela y el flujo sigue sin sugerencia.
    temporizadorRef.current = setTimeout(() => {
      controlador.abort();
    }, TIEMPO_MAXIMO_SUGERENCIA_IA_MS);

    try {
      const descripcion = await alPedir(controlador.signal);
      if (controlador.signal.aborted) {
        alAviso?.(textos.iaAsistida.noDisponible);
        return;
      }
      if (descripcion) {
        alSugerir(descripcion);
      }
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'PLAN_PRO_REQUERIDO') {
        alAviso?.(textos.suscripcion.disponiblePro);
      } else if (error instanceof ErrorApi && error.codigo === 'LIMITE_IA_ALCANZADO') {
        alAviso?.(textos.iaAsistida.limiteAlcanzado);
      } else {
        alAviso?.(textos.iaAsistida.noDisponible);
      }
    } finally {
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
        temporizadorRef.current = null;
      }
      if (controladorRef.current === controlador) {
        controladorRef.current = null;
      }
      setCargando(false);
    }
  };

  if (plan.data && !plan.data.funcionalidades.includes('SUGERENCIAS_IA'))
    return <DisponibleEnPro />;
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={cargando || deshabilitado}
      aria-busy={cargando}
      onClick={() => void pedir()}
    >
      <Sparkles aria-hidden="true" strokeWidth={1.75} />
      {cargando ? textos.iaAsistida.sugiriendo : textos.iaAsistida.sugerirDescripcion}
    </Button>
  );
}
