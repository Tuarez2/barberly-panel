// Completar cita con el pago final (AGE-05, AGE-13, PAG-01, RN-32, RN-33, D-46). El monto sugerido
// viene de la API; si el anticipo cubre todo no hay pago. Lo valida la API; aquí solo se guía.
import { useState } from 'react';

import { useCambiarEstadoCita } from '@/api/citas';
import {
  type EntradaCambiarEstadoCita,
  MAXIMO_MOTIVO_AJUSTE,
  METODOS_PAGO_FINAL,
  type MetodoPagoFinal,
} from '@/api/contrato';
import { avisarExito } from '@/componentes/avisos';
import { Button } from '@/componentes/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/componentes/ui/dialog';
import { Input } from '@/componentes/ui/input';
import { textos } from '@/textos';

import { textoError } from './cita-utilidades';

const t = textos.cita;
const FORMATO_MONTO = /^\d{1,8}(\.\d{1,2})?$/;

interface Props {
  barberiaId: string;
  citaId: string;
  sugerido: string;
  alTerminar: () => void;
  alFallar: (error: unknown) => void;
}

export function CompletarCita({ barberiaId, citaId, sugerido, alTerminar, alFallar }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [metodo, setMetodo] = useState<MetodoPagoFinal>('EFECTIVO');
  const [monto, setMonto] = useState(sugerido);
  const [motivo, setMotivo] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const cambiar = useCambiarEstadoCita(barberiaId);
  const cubierto = Number(sugerido) === 0;
  const difiere = !cubierto && FORMATO_MONTO.test(monto) && Number(monto) !== Number(sugerido);

  function confirmar() {
    let entrada: EntradaCambiarEstadoCita = { estado: 'COMPLETADA' };
    if (!cubierto) {
      if (!FORMATO_MONTO.test(monto) || Number(monto) <= 0) return setProblema(t.montoInvalido);
      if (difiere && motivo.trim() === '') return setProblema(t.motivoAjusteObligatorio);
      entrada = {
        estado: 'COMPLETADA',
        metodo,
        monto: Number(monto).toFixed(2),
        ...(difiere ? { motivoAjuste: motivo.trim() } : {}),
      };
    }
    setProblema(null);
    cambiar.mutate(
      { citaId, entrada },
      {
        onSuccess: () => {
          setAbierto(false);
          avisarExito(t.completadaHecha);
          alTerminar();
        },
        onError: (e) => {
          setProblema(textoError(e));
          alFallar(e);
        },
      },
    );
  }

  return (
    <Dialog open={abierto} onOpenChange={setAbierto}>
      <DialogTrigger asChild>
        <Button className="w-full">{t.completar}</Button>
      </DialogTrigger>
      <DialogContent etiquetaCerrar={t.cerrar}>
        <DialogHeader>
          <DialogTitle>{t.completarTitulo}</DialogTitle>
          <DialogDescription>
            {cubierto ? t.anticipoCubre : t.montoSugerido(sugerido)}
          </DialogDescription>
        </DialogHeader>
        {cubierto ? null : (
          <div className="grid gap-3">
            <fieldset className="grid gap-1">
              <legend className="cuerpo-fuerte text-tinta">{t.metodo}</legend>
              {METODOS_PAGO_FINAL.map((m) => (
                <label key={m} className="flex min-h-11 items-center gap-2 cuerpo text-tinta">
                  <input
                    type="radio"
                    name="metodo-pago"
                    checked={metodo === m}
                    onChange={() => setMetodo(m)}
                  />
                  {t.metodos[m]}
                </label>
              ))}
            </fieldset>
            <div className="grid gap-1">
              <label htmlFor="monto-pago" className="cuerpo-fuerte text-tinta">
                {t.monto}
              </label>
              <Input
                id="monto-pago"
                inputMode="decimal"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
              />
            </div>
            {difiere ? (
              <div className="grid gap-1">
                <label htmlFor="motivo-ajuste" className="cuerpo-fuerte text-tinta">
                  {t.motivoAjuste}
                </label>
                <Input
                  id="motivo-ajuste"
                  value={motivo}
                  maxLength={MAXIMO_MOTIVO_AJUSTE}
                  onChange={(e) => setMotivo(e.target.value)}
                />
              </div>
            ) : null}
          </div>
        )}
        {problema ? (
          <p role="alert" className="texto-chico text-error">
            {problema}
          </p>
        ) : null}
        <DialogFooter>
          <Button disabled={cambiar.isPending} onClick={confirmar}>
            {t.confirmarCompletar}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
