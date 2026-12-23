// Cortes que incluye un servicio (D-131): buscador, los elegidos siempre a la vista, los mas pedidos
// y las familias plegadas. Con 111 cortes, una lista de chips sin orden no se puede usar.
import { Check, ChevronDown, X } from 'lucide-react';
import { useId, useState } from 'react';

import {
  buscarEstilos,
  type CodigoEstiloCorte,
  ESTILOS_CORTE,
  ESTILOS_POPULARES,
  FAMILIAS_CORTE,
  type FamiliaCorte,
} from '@/api/contrato';
import { Input } from '@/componentes/ui/input';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.selectorCortes;

type Estilo = (typeof ESTILOS_CORTE)[number];

const POR_CODIGO = new Map<CodigoEstiloCorte, Estilo>(
  ESTILOS_CORTE.map((estilo) => [estilo.codigo, estilo]),
);
const POPULARES = ESTILOS_POPULARES.flatMap((codigo) => POR_CODIGO.get(codigo) ?? []);
const POR_FAMILIA = FAMILIAS_CORTE.map((familia) => ({
  familia,
  estilos: ESTILOS_CORTE.filter((estilo) => estilo.familia === familia),
}));

const BOTON =
  'inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-chico border px-3 py-1.5 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

interface PropsChips {
  estilos: readonly Estilo[];
  elegidos: ReadonlySet<CodigoEstiloCorte>;
  alAlternar: (codigo: CodigoEstiloCorte) => void;
  alSalir?: () => void;
}

function Chips({ estilos, elegidos, alAlternar, alSalir }: PropsChips) {
  return (
    <div className="flex flex-wrap gap-2">
      {estilos.map((estilo) => {
        const elegido = elegidos.has(estilo.codigo);
        return (
          <button
            key={estilo.codigo}
            type="button"
            aria-pressed={elegido}
            onClick={() => alAlternar(estilo.codigo)}
            onBlur={alSalir}
            className={cn(
              tipografia.textoChico,
              BOTON,
              elegido
                ? 'border-tinta bg-tinta text-fondo'
                : 'border-borde bg-superficie text-tinta hover:bg-fondo',
            )}
          >
            {elegido ? <Check aria-hidden="true" strokeWidth={1.75} className="size-4" /> : null}
            {estilo.nombre}
          </button>
        );
      })}
    </div>
  );
}

// Los de catalogo van aparte, con su aviso: se pueden marcar, pero el asesor no los sugiere.
function Opciones(props: PropsChips) {
  const recomendables = props.estilos.filter((estilo) => estilo.recomendable);
  const catalogo = props.estilos.filter((estilo) => !estilo.recomendable);
  return (
    <div className="grid gap-3">
      {recomendables.length > 0 ? <Chips {...props} estilos={recomendables} /> : null}
      {catalogo.length > 0 ? (
        <div className="grid gap-2">
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.avisoCatalogo}</p>
          <Chips {...props} estilos={catalogo} />
        </div>
      ) : null}
    </div>
  );
}

interface Props {
  elegidos: readonly CodigoEstiloCorte[];
  alCambiar: (codigos: CodigoEstiloCorte[]) => void;
  alSalir?: () => void;
}

export function SelectorCortes({ elegidos, alCambiar, alSalir }: Props) {
  const id = useId();
  const [busqueda, setBusqueda] = useState('');
  const [abiertas, setAbiertas] = useState<ReadonlySet<FamiliaCorte>>(new Set());
  const marcados = new Set(elegidos);

  // Se guardan en el orden de ESTILOS_CORTE, sin repetir.
  const guardar = (siguientes: ReadonlySet<CodigoEstiloCorte>) =>
    alCambiar(
      ESTILOS_CORTE.map((estilo) => estilo.codigo).filter((codigo) => siguientes.has(codigo)),
    );
  const cambiar = (codigos: readonly CodigoEstiloCorte[], marcar: boolean) => {
    const siguientes = new Set(marcados);
    for (const codigo of codigos) {
      if (marcar) siguientes.add(codigo);
      else siguientes.delete(codigo);
    }
    guardar(siguientes);
  };
  const alternar = (codigo: CodigoEstiloCorte) => cambiar([codigo], !marcados.has(codigo));
  const alternarFamilia = (familia: FamiliaCorte) => {
    const siguientes = new Set(abiertas);
    if (!siguientes.delete(familia)) siguientes.add(familia);
    setAbiertas(siguientes);
  };

  const opciones = { elegidos: marcados, alAlternar: alternar, alSalir };
  const resultados = busqueda.trim() ? buscarEstilos(busqueda) : null;
  const titulo = cn(tipografia.textoChico, 'font-semibold text-tinta');

  return (
    <div className="grid gap-4">
      {elegidos.length === 0 ? (
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.sinElegidos}</p>
      ) : (
        <div role="group" aria-labelledby={`${id}-elegidos`} className="grid gap-2">
          <p id={`${id}-elegidos`} className={titulo}>
            {t.elegidos(elegidos.length)}
          </p>
          {/* Con muchos marcados tienen su propio desplazamiento: el buscador no se va abajo. */}
          <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
            {elegidos.map((codigo) => {
              const nombre = POR_CODIGO.get(codigo)?.nombre ?? codigo;
              return (
                <button
                  key={codigo}
                  type="button"
                  aria-label={t.quitar(nombre)}
                  onClick={() => cambiar([codigo], false)}
                  onBlur={alSalir}
                  className={cn(
                    tipografia.textoChico,
                    BOTON,
                    'border-tinta bg-tinta text-fondo hover:opacity-90',
                  )}
                >
                  {nombre}
                  <X aria-hidden="true" strokeWidth={1.75} className="size-4" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Input
        type="search"
        aria-label={t.buscar}
        placeholder={t.buscar}
        value={busqueda}
        onChange={(evento) => setBusqueda(evento.target.value)}
        // Enter aqui no guarda el servicio.
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') evento.preventDefault();
        }}
      />

      {resultados ? (
        <div role="group" aria-label={t.resultados}>
          {resultados.length === 0 ? (
            <p role="status" className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.sinResultados}
            </p>
          ) : (
            <Opciones {...opciones} estilos={resultados} />
          )}
        </div>
      ) : (
        <>
          <div role="group" aria-labelledby={`${id}-populares`} className="grid gap-2">
            <p id={`${id}-populares`} className={titulo}>
              {t.populares}
            </p>
            <Chips {...opciones} estilos={POPULARES} />
          </div>

          <ul className="grid divide-y divide-borde rounded-chico border border-borde">
            {POR_FAMILIA.map(({ familia, estilos }, indice) => {
              const abierta = abiertas.has(familia);
              const codigos = estilos.map((estilo) => estilo.codigo);
              const marcadosDeFamilia = codigos.filter((codigo) => marcados.has(codigo)).length;
              const panel = `${id}-familia-${indice}`;
              return (
                <li key={familia}>
                  <button
                    type="button"
                    aria-expanded={abierta}
                    aria-controls={panel}
                    onClick={() => alternarFamilia(familia)}
                    className={cn(
                      titulo,
                      'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 py-2 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                    )}
                  >
                    <span>{t.familia(familia, marcadosDeFamilia, estilos.length)}</span>
                    <ChevronDown
                      aria-hidden="true"
                      strokeWidth={1.75}
                      className={cn('size-4 shrink-0', abierta && 'rotate-180')}
                    />
                  </button>
                  <div id={panel} hidden={!abierta}>
                    {abierta ? (
                      <div role="group" aria-label={familia} className="grid gap-3 px-3 pb-3">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={marcadosDeFamilia === estilos.length}
                            onClick={() => cambiar(codigos, true)}
                            className={cn(
                              tipografia.textoChico,
                              BOTON,
                              'border-borde bg-fondo text-tinta disabled:cursor-default disabled:opacity-50',
                            )}
                          >
                            {t.marcarFamilia}
                          </button>
                          <button
                            type="button"
                            disabled={marcadosDeFamilia === 0}
                            onClick={() => cambiar(codigos, false)}
                            className={cn(
                              tipografia.textoChico,
                              BOTON,
                              'border-borde bg-fondo text-tinta disabled:cursor-default disabled:opacity-50',
                            )}
                          >
                            {t.quitarFamilia}
                          </button>
                        </div>
                        <Opciones {...opciones} estilos={estilos} />
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
