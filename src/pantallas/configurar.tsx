import { Circle, CircleCheck } from 'lucide-react';
import { Link } from 'react-router';

import type { ConfiguracionBarberia, ElementoPersonal, PasoConfiguracion } from '@/api/contrato';
import { useConfiguracion } from '@/api/panel';
import { useInvitacionPendiente } from '@/api/personal';
import { BarraProgreso } from '@/componentes/barra-progreso';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

import { destinoPaso } from './configuracion-pasos';

const t = textos.configuracion;

export function Configurar() {
  const consulta = useConfiguracion();

  return (
    <Pagina titulo={t.titulo}>
      {consulta.data ? (
        <ListaConfiguracion configuracion={consulta.data} />
      ) : consulta.isPending ? (
        <div className="grid gap-3" aria-hidden="true">
          <Skeleton className="h-2 w-full" />
          {Array.from({ length: 7 }, (_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : (
        <EstadoError
          mensaje={t.error}
          textoReintentar={t.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      )}
    </Pagina>
  );
}

function FilaPaso({
  paso,
  principal,
  invitacion,
}: {
  paso: PasoConfiguracion;
  principal: boolean;
  invitacion?: ElementoPersonal | null;
}) {
  const { membresia } = useBarberiaActiva();
  const esEquipo = paso.codigo === 'EQUIPO' && !paso.completo;
  const ofrecerAtender = esEquipo && !paso.membresiaId && membresia && !membresia.barberoId;
  const destino = destinoPaso(paso);
  const texto = t.pasos[paso.codigo];
  const Icono = paso.completo ? CircleCheck : Circle;
  const destinoAccion =
    esEquipo && !paso.membresiaId && invitacion
      ? `/equipo/${invitacion.membresiaId}#estado`
      : destino;

  return (
    <li
      data-testid={`paso-${paso.codigo}`}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-5"
    >
      <Icono
        aria-hidden="true"
        className={
          paso.completo ? 'size-5 shrink-0 text-exito' : 'size-5 shrink-0 text-texto-secundario'
        }
      />
      <div className={cn('min-w-0 flex-1', !paso.completo && 'basis-44')}>
        <p className="cuerpo-fuerte text-tinta">{texto.titulo}</p>
        {!paso.completo ? (
          <p className="texto-chico text-texto-secundario">
            {invitacion ? t.invitado(invitacion.usuario.nombre) : texto.linea}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {ofrecerAtender ? (
          <Button asChild size="sm" variant={principal ? 'default' : 'outline'}>
            <Link to={`/equipo/${membresia.id}#atencion`}>{textos.personal.yoTambienAtiendo}</Link>
          </Button>
        ) : null}
        {destinoAccion ? (
          <Button asChild size="sm" variant={principal && !ofrecerAtender ? 'default' : 'outline'}>
            <Link
              to={destinoAccion}
              aria-label={paso.completo ? t.editarPaso(texto.titulo) : undefined}
            >
              {paso.completo
                ? t.editar
                : esEquipo && !paso.membresiaId
                  ? invitacion
                    ? t.verInvitacion
                    : textos.personal.invitar
                  : texto.boton}
            </Link>
          </Button>
        ) : null}
        {ofrecerAtender && invitacion ? (
          <Button asChild size="sm" variant="outline">
            <Link to="/equipo/invitar">{textos.personal.invitar}</Link>
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function ListaConfiguracion({ configuracion }: { configuracion: ConfiguracionBarberia }) {
  const { pasos, progreso, publicada } = configuracion;
  const { data: invitacion } = useInvitacionPendiente();
  const equipo = pasos.find((paso) => paso.codigo === 'EQUIPO');
  const siguiente = pasos.find((paso) => paso.requerido && !paso.completo);
  const grupos = [
    { titulo: t.paraPublicar, pasos: pasos.filter((paso) => paso.requerido) },
    { titulo: t.paraAtraer, pasos: pasos.filter((paso) => !paso.requerido) },
  ];

  return (
    <div className="grid gap-6" data-testid="lista-configuracion">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="subtitulo text-tinta">{t.progreso(progreso.completos, progreso.total)}</p>
          {!publicada ? <p className="texto-chico text-texto-secundario">{t.animo}</p> : null}
        </div>
        <BarraProgreso
          valor={progreso.completos}
          total={progreso.total}
          etiqueta={t.progresoEtiqueta}
        />
      </div>
      {grupos
        .filter((grupo) => grupo.pasos.length > 0)
        .map((grupo) => (
          <section key={grupo.titulo} aria-label={grupo.titulo} className="grid gap-2">
            <h2 className="subtitulo text-tinta">{grupo.titulo}</h2>
            <ul className="divide-y divide-borde rounded-tarjeta border border-borde bg-superficie">
              {grupo.pasos.map((paso) => (
                <FilaPaso
                  key={paso.codigo}
                  paso={paso}
                  principal={siguiente?.codigo === paso.codigo}
                  invitacion={paso.codigo === 'EQUIPO' && !paso.completo ? invitacion : null}
                />
              ))}
            </ul>
            {invitacion && equipo?.completo && grupo.pasos.includes(equipo) ? (
              <p className="texto-chico text-texto-secundario">
                {t.invitado(invitacion.usuario.nombre)}
              </p>
            ) : null}
          </section>
        ))}
    </div>
  );
}
