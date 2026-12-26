// Vista Lista de la Agenda (ADM-08): GET citas paginado del mes, con búsqueda q (≥ 2 caracteres, con
// pausa) y los filtros de barbero y estado. Las horas van en la zona de la barbería.
import { CalendarX } from 'lucide-react';
import { useCallback, useState } from 'react';

import type { EstadoCita } from '@/api/contrato';
import { useCitas } from '@/api/citas';
import { AvisoActualizacionFallida } from '@/componentes/aviso-actualizacion-fallida';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { MarcaClienteInsignia } from '@/componentes/marca-cliente';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/componentes/ui/table';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { clasificarFalloActualizacion } from '@/utilidades/usar-actualizacion-visible';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { Buscador } from './agenda-controles';
import { InsigniaEstado } from './agenda-estado';
import { horaLocal, rangoLista } from './agenda-utilidades';

const t = textos.agenda;

interface Props {
  barberiaId: string;
  fecha: string;
  zona: string;
  barberoId: string | null;
  estado: EstadoCita | null;
  alAbrirCita: (citaId: string) => void;
}

function formatoFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

// Se monta con `key` de fecha, barbero y estado: cambiar un filtro reinicia la página.
export function AgendaLista({ barberiaId, fecha, zona, barberoId, estado, alAbrirCita }: Props) {
  const [q, setQ] = useState<string | undefined>(undefined);
  const [pagina, setPagina] = useState(1);
  const alBuscar = useCallback((nueva: string | undefined) => {
    setQ(nueva);
    setPagina(1);
  }, []);
  const { desde, hasta } = rangoLista(fecha);
  const consulta = useCitas(barberiaId, {
    desde,
    hasta,
    barberoId: barberoId ?? undefined,
    estado: estado ? [estado] : undefined,
    q,
    pagina,
  });

  const motivoFallo = consulta.isError ? clasificarFalloActualizacion(consulta.error) : null;
  const datosDisponibles =
    consulta.data && (!consulta.isError || motivoFallo !== null) ? consulta.data : undefined;

  let cuerpo: React.ReactNode;
  if (consulta.isError && !datosDisponibles) {
    cuerpo = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else if (!datosDisponibles) {
    cuerpo = (
      <div className="grid gap-2" role="status" aria-label={t.cargando}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  } else if (datosDisponibles.datos.length === 0) {
    cuerpo = <EstadoVacio icono={CalendarX} texto={t.sinCitasLista} />;
  } else {
    const { datos, meta } = datosDisponibles;
    const paginas = Math.max(1, Math.ceil(meta.total / Math.max(meta.limite, 1)));
    cuerpo = (
      <>
        <div className="min-w-0 max-w-full overflow-x-auto rounded-tarjeta border border-borde bg-superficie">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.columnas.cliente}</TableHead>
                <TableHead>{t.columnas.fecha}</TableHead>
                <TableHead>{t.columnas.servicio}</TableHead>
                <TableHead>{t.columnas.barbero}</TableHead>
                <TableHead>{t.columnas.estado}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {datos.map((cita) => {
                const cliente = cita.cliente.nombre ?? t.sinNombre;
                const inicio = horaLocal(cita.iniciaEn, zona);
                const textoMarca = cita.marcaCliente ? t.marcasCliente[cita.marcaCliente] : null;
                const textoEstado = textoMarca
                  ? `${t.estados[cita.estado]}, ${textoMarca}`
                  : t.estados[cita.estado];
                return (
                  <TableRow key={cita.id}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          aria-label={t.citaEtiqueta(
                            cliente,
                            cita.servicio.nombre,
                            cita.barbero.nombreVisible,
                            inicio,
                            horaLocal(cita.terminaEn, zona),
                            textoEstado,
                          )}
                          onClick={() => alAbrirCita(cita.id)}
                          data-cita-id={cita.id}
                          className={cn(
                            tipografia.cuerpoFuerte,
                            'min-h-11 cursor-pointer rounded-chico text-left text-tinta outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring',
                          )}
                        >
                          {cliente}
                        </button>
                        <MarcaClienteInsignia marca={cita.marcaCliente} compacta />
                      </div>
                    </TableCell>
                    <TableCell>
                      {formatoFecha(aFechaHoraLocal(cita.iniciaEn, zona).fecha)} {inicio}
                    </TableCell>
                    <TableCell>{cita.servicio.nombre}</TableCell>
                    <TableCell>{cita.barbero.nombreVisible}</TableCell>
                    <TableCell>
                      <InsigniaEstado estado={cita.estado} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        {paginas > 1 ? (
          <nav
            className="flex items-center justify-end gap-3"
            aria-label={t.pagina(meta.pagina, paginas)}
          >
            <Button
              type="button"
              variant="outline"
              disabled={meta.pagina <= 1}
              onClick={() => setPagina(meta.pagina - 1)}
            >
              {t.paginaAnterior}
            </Button>
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.pagina(meta.pagina, paginas)}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={meta.pagina >= paginas}
              onClick={() => setPagina(meta.pagina + 1)}
            >
              {t.paginaSiguiente}
            </Button>
          </nav>
        ) : null}
      </>
    );
  }

  return (
    <div data-testid="agenda-lista" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <Buscador alBuscar={alBuscar} />
      {consulta.isError && datosDisponibles && motivoFallo ? (
        <AvisoActualizacionFallida
          motivo={motivoFallo}
          actualizadoEn={consulta.dataUpdatedAt}
          zonaHoraria={zona}
        />
      ) : null}
      {cuerpo}
    </div>
  );
}
