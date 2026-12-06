// Editor de la grilla semanal de una pestaña de Horarios (ADM-05, RN-05, D-31, D-44): estado de la
// semana, validación junto al campo, acciones masivas, barra de cambios y guardado con simulación.
import { CalendarOff } from 'lucide-react';
import { useId, useState } from 'react';

import { AvisoError } from '@/componentes/aviso-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { DIAS } from './gestion-horario-esquema';
import { ListaCitasAfectadas } from './horarios-citas';
import { type CambioSemana, FilaDia } from './horarios-fila';
import {
  aplicarLunesAViernes,
  copiarDia,
  type DiaGrilla,
  filasDesdeSemana,
  hayCambios,
  hayErrores,
  salidasDeBarberia,
  type SemanaGrilla,
  validarSemana,
} from './horarios-grilla';
import { DialogoCitasAfectadas, useGuardadoGrilla } from './horarios-guardado';

const t = textos.horarios;

function resumenGrilla(dia: DiaGrilla | undefined): string {
  if (!dia?.abierto) return t.cerrado;
  const rango = t.rango(dia.apertura, dia.cierre);
  return dia.pausa ? `${rango} · ${t.pausa(dia.pausa.inicio, dia.pausa.fin)}` : rango;
}

interface Props {
  inicial: SemanaGrilla;
  // Horario de la barbería: solo en la pestaña de un barbero (referencia y avisos, RN-05).
  referencia?: SemanaGrilla;
  barberoId?: string;
}

export function EditorHorario({ inicial, referencia, barberoId }: Props) {
  const idOrigen = useId();
  const [base, setBase] = useState(inicial);
  const [semana, setSemana] = useState(inicial);
  const [origen, setOrigen] = useState('1');
  const sinHorarioBase = barberoId !== undefined && filasDesdeSemana(base).length === 0;
  const [iniciado, setIniciado] = useState(false);

  const errores = validarSemana(semana);
  const salidas = referencia ? salidasDeBarberia(semana, referencia) : [];
  const cambios = hayCambios(base, semana);
  const guardado = useGuardadoGrilla(barberoId, () => {
    setBase(semana);
    setIniciado(true);
  });

  const cambiar: CambioSemana = (cambio) => setSemana(cambio);
  const copiar = (desde: number, destinos: number[]) =>
    setSemana((actual) => copiarDia(actual, desde, destinos));

  if (sinHorarioBase && !iniciado) {
    return (
      <div className="grid gap-3">
        <EstadoVacio
          icono={CalendarOff}
          texto={t.sinHorarioBarbero}
          textoAccion={t.copiarDeBarberia}
          alAccion={() => {
            if (referencia) setSemana(copiarSemana(referencia));
            setIniciado(true);
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="justify-self-center"
          onClick={() => setIniciado(true)}
        >
          {t.empezarEnBlanco}
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      {referencia && filasDesdeSemana(referencia).length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.barberiaSinHorario}</p>
      ) : null}
      {!referencia && filasDesdeSemana(base).length === 0 ? (
        <p className={cn(tipografia.cuerpo, 'text-aviso')}>{t.sinHorarioBarberia}</p>
      ) : null}
      {guardado.error ? <AvisoError mensaje={guardado.error} /> : null}
      {guardado.informativas.length > 0 ? (
        <section
          aria-label={t.afectadas}
          className="grid gap-2 rounded-tarjeta border border-aviso bg-superficie px-5 py-4"
        >
          <h2 className={cn(tipografia.cuerpoFuerte, 'text-aviso')}>{t.afectadas}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {t.afectadasGuardadas}
          </p>
          <ListaCitasAfectadas citas={guardado.informativas} />
        </section>
      ) : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <label htmlFor={idOrigen} className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {t.diaOrigen}
          </label>
          <select
            id={idOrigen}
            value={origen}
            onChange={(evento) => setOrigen(evento.target.value)}
            className="cuerpo h-11 rounded-chico border border-borde bg-superficie px-3 text-tinta outline-none focus-visible:border-primario focus-visible:ring-[3px] focus-visible:ring-ring/30"
          >
            {DIAS.map((dia) => (
              <option key={dia.numero} value={dia.numero}>
                {dia.nombre}
              </option>
            ))}
          </select>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setSemana((actual) => aplicarLunesAViernes(actual, Number(origen)))}
        >
          {t.aplicarLunesViernes}
        </Button>
      </div>

      <ul aria-label={t.semana} className="divide-y divide-borde border-y border-borde">
        {semana.map((dia) => (
          <li key={dia.diaSemana}>
            <FilaDia
              dia={dia}
              errores={errores[dia.diaSemana] ?? {}}
              alCambiar={cambiar}
              alCopiar={copiar}
              referencia={
                referencia
                  ? t.referencia(
                      resumenGrilla(referencia.find((otro) => otro.diaSemana === dia.diaSemana)),
                    )
                  : undefined
              }
              salida={salidas.find((salida) => salida.diaSemana === dia.diaSemana)}
            />
          </li>
        ))}
      </ul>

      <GuardadoFormulario
        hayCambios={cambios}
        guardando={guardado.ocupado}
        guardarDeshabilitado={hayErrores(semana)}
        alDescartar={() => {
          setSemana(base);
          setIniciado(false);
        }}
        alGuardar={() => void guardado.guardar(filasDesdeSemana(semana))}
      />
      <DialogoCitasAfectadas
        citas={guardado.pendiente?.citas ?? null}
        guardando={guardado.ocupado}
        alConfirmar={() => void guardado.confirmar()}
        alVolver={guardado.cancelar}
      />
    </div>
  );
}

function copiarSemana(semana: SemanaGrilla): SemanaGrilla {
  return semana.map((dia) => ({ ...dia, pausa: dia.pausa ? { ...dia.pausa } : null }));
}
