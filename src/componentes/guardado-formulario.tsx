// Guardado claro de un formulario (PNL-01, Principio de UI 3): barra fija inferior con Descartar y
// Guardar mientras haya cambios, y confirmación al salir (useBlocker y beforeunload).
import { BarraCambios, ConfirmarSalida, useCambiosSinGuardar } from '@/componentes/barra-cambios';
import { textos } from '@/textos';

const t = textos.guardado;

interface Props {
  hayCambios: boolean;
  guardando: boolean;
  alDescartar: () => void;
  alGuardar: () => void;
  guardarDeshabilitado?: boolean;
}

export function GuardadoFormulario({
  hayCambios,
  guardando,
  alDescartar,
  alGuardar,
  guardarDeshabilitado,
}: Props) {
  const bloqueador = useCambiosSinGuardar(hayCambios);
  return (
    <>
      <BarraCambios
        hayCambios={hayCambios}
        texto={t.barra}
        textoDescartar={t.descartar}
        textoGuardar={t.guardar}
        textoGuardando={t.guardando}
        alDescartar={alDescartar}
        alGuardar={alGuardar}
        guardando={guardando}
        guardarDeshabilitado={guardarDeshabilitado}
      />
      <ConfirmarSalida
        bloqueador={bloqueador}
        titulo={t.salirTitulo}
        descripcion={t.salirDescripcion}
        textoQuedarse={t.quedarse}
        textoSalir={t.salir}
      />
    </>
  );
}
