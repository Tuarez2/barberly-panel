// /equipo/:membresiaId/horarios/:dia (ADM-06, RN-05, RN-24, D-31, D-44, Hueco 9 de
// pantallas.md): edita un dia del horario propio de un barbero reutilizando FormularioDia con PUT
// /barberias/:id/horarios y `barberoId`. Muestra el horario general del dia como referencia.
import { useParams } from 'react-router';

import { guardarHorarioBarbero, useHorarios } from '@/api/horarios';
import { usePersonal } from '@/api/personal';
import { AvisoError } from '@/componentes/aviso-error';
import { Pagina } from '@/componentes/pagina';
import { FormularioDia } from '@/pantallas/gestion-horario-dia';
import {
  DIAS,
  horarioDeBarbero,
  horarioGeneral,
  resumenDia,
} from '@/pantallas/gestion-horario-esquema';
import { CargaHorarios, ErrorHorarios } from '@/pantallas/gestion-horarios';
import { CargaPersonal, ErrorPersonal } from '@/pantallas/gestion-personal';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.horarioBarbero;
const tDetalle = textos.detallePersonal;

export function GestionPersonalHorarioDia() {
  const { membresiaId, dia: slug } = useParams();
  const dia = DIAS.find((otro) => otro.slug === slug);
  const { barberiaId } = useBarberiaActiva();
  const consultaPersonal = usePersonal();
  const consultaHorarios = useHorarios();

  const elemento = consultaPersonal.data?.datos.find((item) => item.membresiaId === membresiaId);
  const barbero = elemento?.barbero ?? null;
  const volverA = membresiaId ? `/equipo/${membresiaId}` : '/equipo';

  const filaGeneral =
    dia && consultaHorarios.data
      ? horarioGeneral(consultaHorarios.data).find((fila) => fila.diaSemana === dia.numero)
      : undefined;

  const nombre = barbero?.nombreVisible ?? tDetalle.titulo;
  const titulo =
    barbero && dia
      ? t.titulo(barbero.nombreVisible, dia.nombre)
      : dia
        ? textos.editarDia.titulo(dia.nombre)
        : tDetalle.horarioTitulo;

  return (
    <Pagina
      titulo={titulo}
      migas={[
        { texto: textos.panel.equipo, ruta: '/equipo' },
        { texto: nombre, ruta: volverA },
        { texto: dia?.nombre ?? textos.migas.horario },
      ]}
    >
      {!dia ? <AvisoError mensaje={textos.editarDia.noEncontrado} /> : null}
      {dia && consultaPersonal.isPending ? <CargaPersonal /> : null}
      {dia && consultaPersonal.isError ? (
        <ErrorPersonal
          error={consultaPersonal.error}
          alReintentar={() => void consultaPersonal.refetch()}
        />
      ) : null}
      {dia && consultaPersonal.data && !barbero ? (
        <AvisoError mensaje={tDetalle.noEncontrado} />
      ) : null}
      {dia && barbero && consultaHorarios.isPending ? <CargaHorarios /> : null}
      {dia && barbero && consultaHorarios.isError ? (
        <ErrorHorarios
          error={consultaHorarios.error}
          alReintentar={() => void consultaHorarios.refetch()}
        />
      ) : null}
      {dia && barbero && consultaHorarios.data && barberiaId && membresiaId ? (
        <FormularioDia
          key={`${barberiaId}-${barbero.id}-${dia.slug}`}
          dia={dia}
          horariosActuales={horarioDeBarbero(consultaHorarios.data, barbero.id)}
          barberiaId={barberiaId}
          alGuardar={(horarios) => guardarHorarioBarbero(barberiaId, barbero.id, horarios)}
          rutaVolver={volverA}
          revalidarBarberia={false}
          etiquetaAbierto={t.trabaja}
          ayudaAbierto={t.ayudaTrabaja}
          etiquetaFormulario={t.titulo(barbero.nombreVisible, dia.nombre)}
          referencia={
            <p
              className={cn(
                tipografia.textoChico,
                filaGeneral ? 'cifra text-texto-secundario' : 'text-aviso',
              )}
            >
              {filaGeneral ? t.referenciaGeneral(resumenDia(filaGeneral)) : t.barberiaCerrada}
            </p>
          }
        />
      ) : null}
    </Pagina>
  );
}
