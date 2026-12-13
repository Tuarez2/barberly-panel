// Controles de la Agenda (AGE-01 a AGE-05): vista, fecha, popover de filtros con leyenda y búsqueda.
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';

import { urlArchivo } from '@/api/cliente';
import { ESTADOS_CITA, type EstadoCita } from '@/api/contrato';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Input } from '@/componentes/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/componentes/ui/popover';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { Leyenda } from './agenda-estado';
import { etiquetaFecha, type VistaAgenda } from './agenda-utilidades';

const t = textos.agenda;

export interface BarberoColumna {
  id: string;
  nombre: string;
  urlFoto: string | null;
}

const CLASE_SEGMENTO =
  'cuerpo-fuerte inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-boton border border-borde bg-superficie px-4 text-tinta outline-none transition-colors duration-(--duracion-rapida) ease-(--curva-salida) hover:bg-fondo focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-tinta aria-pressed:bg-fondo aria-pressed:ring-1 aria-pressed:ring-tinta';

function Segmentos<T extends string>({
  etiqueta,
  opciones,
  valor,
  alCambiar,
}: {
  etiqueta: string;
  opciones: { valor: T; texto: string; foto?: string | null }[];
  valor: T;
  alCambiar: (valor: T) => void;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-2">
      {opciones.map((opcion) => (
        <button
          key={opcion.valor}
          type="button"
          aria-pressed={opcion.valor === valor}
          className={CLASE_SEGMENTO}
          onClick={() => alCambiar(opcion.valor)}
        >
          {opcion.foto !== undefined ? (
            opcion.foto ? (
              <img
                src={urlArchivo(opcion.foto)}
                alt=""
                className="size-6 rounded-total object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-6 items-center justify-center rounded-total bg-borde text-texto-secundario texto-chico"
              >
                {opcion.texto.charAt(0).toUpperCase()}
              </span>
            )
          ) : null}
          {opcion.texto}
        </button>
      ))}
    </div>
  );
}

export function SelectorVista({
  vista,
  alCambiar,
}: {
  vista: VistaAgenda;
  alCambiar: (vista: VistaAgenda) => void;
}) {
  return (
    <Segmentos
      etiqueta={t.vistas.etiqueta}
      valor={vista}
      alCambiar={alCambiar}
      opciones={(['DIA', 'SEMANA', 'LISTA'] as const).map((v) => ({
        valor: v,
        texto: t.vistas[v],
      }))}
    />
  );
}

export function NavegacionFecha({
  fecha,
  vista,
  alMover,
  alIrAHoy,
}: {
  fecha: string;
  vista: VistaAgenda;
  alMover: (sentido: 1 | -1) => void;
  alIrAHoy: () => void;
}) {
  return (
    <div role="group" aria-label={t.fecha.etiqueta} className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t.fecha.anterior}
        onClick={() => alMover(-1)}
      >
        <ChevronLeft aria-hidden="true" strokeWidth={1.75} />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={t.fecha.siguiente}
        onClick={() => alMover(1)}
      >
        <ChevronRight aria-hidden="true" strokeWidth={1.75} />
      </Button>
      <Button type="button" variant="outline" onClick={alIrAHoy}>
        {t.fecha.hoy}
      </Button>
      <p
        aria-live="polite"
        data-testid="etiqueta-fecha"
        className={cn(tipografia.cuerpoFuerte, 'text-tinta capitalize')}
      >
        {etiquetaFecha(fecha, vista)}
      </p>
    </div>
  );
}

export function FiltroBarberos({
  barberos,
  valor,
  alCambiar,
}: {
  barberos: BarberoColumna[];
  valor: string | null;
  alCambiar: (id: string | null) => void;
}) {
  return (
    <Segmentos
      etiqueta={t.filtros.barbero}
      valor={valor ?? ''}
      alCambiar={(id) => alCambiar(id === '' ? null : id)}
      opciones={[
        { valor: '', texto: t.filtros.todosBarberos },
        ...barberos.map((b) => ({ valor: b.id, texto: b.nombre, foto: b.urlFoto })),
      ]}
    />
  );
}

export function FiltroEstado({
  valor,
  alCambiar,
}: {
  valor: EstadoCita | null;
  alCambiar: (estado: EstadoCita | null) => void;
}) {
  return (
    <Segmentos
      etiqueta={t.filtros.estado}
      valor={valor ?? ''}
      alCambiar={(estado) => alCambiar(estado === '' ? null : (estado as EstadoCita))}
      opciones={[
        { valor: '', texto: t.filtros.todosEstados },
        ...ESTADOS_CITA.map((e) => ({ valor: e as string, texto: t.estados[e] })),
      ]}
    />
  );
}

export function BotonFiltros({
  barberos,
  barberoId,
  estado,
  alCambiarBarbero,
  alCambiarEstado,
  alLimpiar,
}: {
  barberos: BarberoColumna[];
  barberoId: string | null;
  estado: EstadoCita | null;
  alCambiarBarbero: (id: string | null) => void;
  alCambiarEstado: (estado: EstadoCita | null) => void;
  alLimpiar: () => void;
}) {
  const activos = (barberoId ? 1 : 0) + (estado ? 1 : 0);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" data-testid="boton-filtros">
          <SlidersHorizontal aria-hidden="true" strokeWidth={1.75} />
          {t.filtros.boton}
          {activos > 0 ? (
            <Badge variant="acento" data-testid="contador-filtros">
              {activos}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        data-testid="panel-filtros"
        className="grid w-80 max-w-[calc(100vw-2rem)] gap-4 sm:w-96"
      >
        <div className="flex items-center justify-between gap-2">
          <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.filtros.boton}</p>
          {activos > 0 ? (
            <Button type="button" variant="ghost" size="sm" onClick={alLimpiar}>
              {t.filtros.limpiar}
            </Button>
          ) : null}
        </div>
        <div className="grid gap-1.5">
          <p className={cn(tipografia.textoChico, 'font-semibold text-texto-secundario')}>
            {t.filtros.barbero}
          </p>
          <FiltroBarberos barberos={barberos} valor={barberoId} alCambiar={alCambiarBarbero} />
        </div>
        <div className="grid gap-1.5">
          <p className={cn(tipografia.textoChico, 'font-semibold text-texto-secundario')}>
            {t.filtros.estado}
          </p>
          <FiltroEstado valor={estado} alCambiar={alCambiarEstado} />
        </div>
        <div className="grid gap-1.5 border-t border-borde pt-3">
          <p className={cn(tipografia.textoChico, 'font-semibold text-texto-secundario')}>
            {t.leyenda}
          </p>
          <Leyenda />
        </div>
      </PopoverContent>
    </Popover>
  );
}

const MINIMO_BUSQUEDA = 2;
const ESPERA_BUSQUEDA_MS = 350;

// Entrega `alBuscar` con el texto (recortado, ≥ 2 caracteres) tras una pausa; si es más corto, undefined.
export function Buscador({ alBuscar }: { alBuscar: (q: string | undefined) => void }) {
  const [texto, setTexto] = useState('');

  useEffect(() => {
    const recortado = texto.trim();
    const q = recortado.length >= MINIMO_BUSQUEDA ? recortado.slice(0, 40) : undefined;
    const temporizador = setTimeout(() => alBuscar(q), ESPERA_BUSQUEDA_MS);
    return () => clearTimeout(temporizador);
  }, [texto, alBuscar]);

  return (
    <div className="relative max-w-sm">
      <Search
        aria-hidden="true"
        strokeWidth={1.75}
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-texto-secundario"
      />
      <Input
        type="search"
        value={texto}
        maxLength={40}
        aria-label={t.filtros.buscar}
        placeholder={t.filtros.buscarPlaceholder}
        className="pl-9"
        onChange={(evento) => setTexto(evento.target.value)}
      />
    </div>
  );
}
