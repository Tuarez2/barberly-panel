// Demanda de /estadisticas (E5.C, T6.10: EST-04 a EST-07, HU-EST-02, D-85): ocupacion por barbero,
// mapa de calor (tabla accesible pintada como cuadricula), cancelaciones y ausencias, servicios,
// asesor y clientes. "Sin visitas en 45 dias" se explica como distinto de "Por recuperar" (D-69).
import { Link } from 'react-router';

import type { DemandaEstadisticas } from '@/api/contrato';
import { Card, CardContent } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { BarrasHorizontales, TarjetaSeccion } from './estadisticas-graficos';

const t = textos.estadisticas;

const Vacio = ({ texto }: { texto: string }) => (
  <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{texto}</p>
);

const hora = (valor: number) => `${String(valor).padStart(2, '0')}:00`;

// Cinco niveles de intensidad sobre el color primario; la cantidad va siempre en texto.
const NIVELES = [0.12, 0.3, 0.5, 0.72, 1] as const;

function nivel(citas: number, maximo: number): number {
  if (citas <= 0 || maximo <= 0) return -1;
  return Math.min(NIVELES.length - 1, Math.ceil((citas / maximo) * NIVELES.length) - 1);
}

function MapaCalor({ celdas }: { celdas: DemandaEstadisticas['mapaCalor'] }) {
  if (celdas.length === 0) return <Vacio texto={t.sinCitas} />;
  const horas = celdas.map((celda) => celda.hora);
  const primera = Math.min(...horas);
  const ultima = Math.max(...horas);
  const filas = Array.from({ length: ultima - primera + 1 }, (_, i) => primera + i);
  const porClave = new Map(
    celdas.map((celda) => [`${celda.diaSemana}-${celda.hora}`, celda.citas]),
  );
  const maximo = Math.max(...celdas.map((celda) => celda.citas));
  return (
    <div className="grid gap-3">
      {/* En movil la tabla cabe en la tarjeta (sin cortar la columna D) y deja margen interno. */}
      <div className="overflow-x-auto pr-1 sm:pr-0">
        <table className="w-full border-separate border-spacing-1" data-testid="mapa-calor">
          <caption className="sr-only">{t.mapaCaption}</caption>
          <thead>
            <tr>
              <th scope="col" className="w-11 sm:w-14">
                <span className="sr-only">{t.mapaHora}</span>
              </th>
              {t.diasIniciales.map((inicial, indice) => (
                <th
                  key={t.diasLargos[indice]}
                  scope="col"
                  className={cn(tipografia.textoChico, 'font-normal text-texto-secundario')}
                >
                  <span aria-hidden="true">{inicial}</span>
                  <span className="sr-only">{t.diasLargos[indice]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((h) => (
              <tr key={h}>
                <th
                  scope="row"
                  className={cn(
                    tipografia.textoChico,
                    'pr-1 text-left font-normal text-texto-secundario tabular-nums',
                  )}
                >
                  {hora(h)}
                </th>
                {t.diasLargos.map((dia, indice) => {
                  const citas = porClave.get(`${indice + 1}-${h}`) ?? 0;
                  const n = nivel(citas, maximo);
                  return (
                    <td
                      key={dia}
                      title={t.mapaCelda(dia, hora(h), citas)}
                      data-testid={`celda-${indice + 1}-${h}`}
                      data-nivel={n}
                      className="h-8 min-w-7 rounded-chico border border-borde p-0 sm:min-w-8"
                      style={
                        n >= 0
                          ? {
                              backgroundColor: `color-mix(in oklab, var(--color-primario) ${(NIVELES[n] ?? 1) * 100}%, transparent)`,
                            }
                          : undefined
                      }
                    >
                      <span className="sr-only">{citas}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div
        aria-hidden="true"
        className={cn(tipografia.textoChico, 'flex items-center gap-1.5 text-texto-secundario')}
      >
        <span>{t.mapaMenos}</span>
        {NIVELES.map((opacidad) => (
          <span
            key={opacidad}
            className="size-4 rounded-sm"
            style={{
              backgroundColor: `color-mix(in oklab, var(--color-primario) ${opacidad * 100}%, transparent)`,
            }}
          />
        ))}
        <span>{t.mapaMas}</span>
      </div>
    </div>
  );
}

function picoDemanda(celdas: DemandaEstadisticas['mapaCalor']): string | undefined {
  const pico = celdas.reduce<(typeof celdas)[number] | null>(
    (mejor, celda) => (celda.citas > (mejor?.citas ?? 0) ? celda : mejor),
    null,
  );
  if (!pico) return undefined;
  return t.mapaPico(t.diasLargos[pico.diaSemana - 1] ?? '', hora(pico.hora), hora(pico.hora + 1));
}

function Cifra({ etiqueta, valor, testId }: { etiqueta: string; valor: string; testId: string }) {
  return (
    <div data-testid={testId}>
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{etiqueta}</p>
      <p className={cn(tipografia.cifra, 'text-tinta tabular-nums')}>{valor}</p>
    </div>
  );
}

function FilaDato({
  etiqueta,
  valor,
  testId,
}: {
  etiqueta: string;
  valor: number;
  testId: string;
}) {
  return (
    <div
      data-testid={testId}
      className="flex items-baseline justify-between gap-3 border-b border-borde py-2 last:border-b-0"
    >
      <dt className={cn(tipografia.textoChico, 'text-texto-secundario')}>{etiqueta}</dt>
      <dd className={cn(tipografia.cuerpoFuerte, 'text-tinta tabular-nums')}>{valor}</dd>
    </div>
  );
}

export function Demanda({
  datos,
  filtradoPorBarbero,
}: {
  datos: DemandaEstadisticas;
  filtradoPorBarbero: boolean;
}) {
  const { ocupacion, cancelaciones, servicios, asesor, clientes } = datos;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TarjetaSeccion
        id="titulo-ocupacion"
        titulo={t.ocupacionTitulo}
        subtitulo={t.ocupacionTotal(ocupacion.total)}
        data-testid="seccion-ocupacion"
      >
        {ocupacion.porBarbero.every((fila) => fila.minutosDisponibles === 0) ? (
          <Vacio texto={t.sinHorario} />
        ) : (
          <BarrasHorizontales
            escala={100}
            filas={ocupacion.porBarbero.map((fila) => ({
              clave: `ocupacion-${fila.barberoId}`,
              etiqueta: fila.nombreVisible,
              valor: fila.ocupacion,
              texto: t.ocupacionFila(
                fila.ocupacion,
                fila.minutosReservados,
                fila.minutosDisponibles,
              ),
            }))}
          />
        )}
      </TarjetaSeccion>

      <TarjetaSeccion
        id="titulo-mapa"
        titulo={t.mapaTitulo}
        subtitulo={picoDemanda(datos.mapaCalor)}
        data-testid="seccion-mapa"
      >
        <MapaCalor celdas={datos.mapaCalor} />
      </TarjetaSeccion>

      <section aria-label={`${t.cancelaciones} y ${t.ausencias}`} className="lg:col-span-2">
        <Card className="py-5">
          <CardContent className="grid gap-2">
            <div className="grid grid-cols-2 gap-5">
              <Cifra
                etiqueta={t.cancelaciones}
                valor={String(cancelaciones.total)}
                testId="cifra-cancelaciones"
              />
              <Cifra
                etiqueta={t.ausencias}
                valor={String(datos.ausencias)}
                testId="cifra-ausencias"
              />
            </div>
            <p
              data-testid="detalle-cancelaciones"
              className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}
            >
              {t.cancelacionesDetalle(
                cancelaciones.porCliente,
                cancelaciones.porPersonal,
                cancelaciones.porSistema,
              )}
            </p>
          </CardContent>
        </Card>
      </section>

      <TarjetaSeccion
        id="titulo-servicios"
        titulo={t.serviciosSolicitados}
        data-testid="seccion-servicios"
      >
        {servicios.masSolicitados.length === 0 ? (
          <Vacio texto={t.sinServicios} />
        ) : (
          <BarrasHorizontales
            filas={servicios.masSolicitados.map((fila) => ({
              clave: `solicitado-${fila.servicioId}`,
              etiqueta: fila.nombre,
              valor: fila.citas,
              texto: t.citasServicio(fila.citas),
            }))}
          />
        )}
      </TarjetaSeccion>

      <TarjetaSeccion
        id="titulo-servicios-ingresos"
        titulo={t.serviciosIngresos}
        data-testid="seccion-servicios-ingresos"
      >
        {servicios.masIngresos.length === 0 ? (
          <Vacio texto={t.sinIngresos} />
        ) : (
          <BarrasHorizontales
            filas={servicios.masIngresos.map((fila) => ({
              clave: `ingreso-${fila.servicioId}`,
              etiqueta: fila.nombre,
              valor: Number(fila.total),
              texto: `$${fila.total}`,
            }))}
          />
        )}
      </TarjetaSeccion>

      <TarjetaSeccion id="titulo-asesor" titulo={t.asesorTitulo} data-testid="seccion-asesor">
        <div className="grid grid-cols-2 gap-5">
          <Cifra
            etiqueta={t.asesorConsultas}
            valor={String(asesor.consultas)}
            testId="cifra-consultas"
          />
          <Cifra
            etiqueta={t.asesorReservaron}
            valor={t.asesorReservaronValor(asesor.conReserva, asesor.conversion)}
            testId="cifra-reservaron"
          />
        </div>
        {asesor.cortesMasRecomendados.length === 0 ? (
          <Vacio texto={t.sinConsultas} />
        ) : (
          <div className="grid gap-1">
            <h3 className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.asesorCortes}</h3>
            <dl>
              {asesor.cortesMasRecomendados.map((corte) => (
                <FilaDato
                  key={corte.servicioId}
                  etiqueta={corte.nombre}
                  valor={corte.veces}
                  testId={`corte-${corte.servicioId}`}
                />
              ))}
            </dl>
          </div>
        )}
        {filtradoPorBarbero ? <Vacio texto={t.asesorSinBarbero} /> : null}
      </TarjetaSeccion>

      <TarjetaSeccion id="titulo-clientes" titulo={t.clientesTitulo} data-testid="seccion-clientes">
        <dl>
          <FilaDato etiqueta={t.clientesNuevos} valor={clientes.nuevos} testId="clientes-nuevos" />
          <FilaDato
            etiqueta={t.clientesRecurrentes}
            valor={clientes.recurrentes}
            testId="clientes-recurrentes"
          />
          <FilaDato
            etiqueta={t.clientesFrecuentes}
            valor={clientes.frecuentes}
            testId="clientes-frecuentes"
          />
        </dl>
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.clientesAyuda}</p>
        <dl>
          <FilaDato
            etiqueta={t.clientesSinVisitas}
            valor={clientes.sinVisitas45}
            testId="clientes-sin-visitas"
          />
        </dl>
        <p
          data-testid="ayuda-sin-visitas"
          className={cn(tipografia.textoChico, 'text-texto-secundario')}
        >
          {t.clientesSinVisitasAyuda}{' '}
          <Link
            to="/clientes-inactivos"
            className="font-semibold text-tinta underline underline-offset-4 hover:no-underline"
          >
            {t.verPorRecuperar}
          </Link>
        </p>
      </TarjetaSeccion>
    </div>
  );
}
