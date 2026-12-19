// Contenido del detalle de cita (AGE-03, AGE-04, AGE-05, D-38; Figma 17:1190): estado, cliente,
// servicio, ficha de estilo y las acciones que aplican, con la razón cuando falta alguna.
import { Phone, UserRound } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';

import { invalidarAgenda, useCambiarEstadoCita } from '@/api/citas';
import { useFichaEstilo } from '@/api/citas-detalle';
import { urlArchivo } from '@/api/cliente';
import type { CitaPersonal } from '@/api/contrato';
import { avisarExito } from '@/componentes/avisos';
import { MarcaClienteInsignia } from '@/componentes/marca-cliente';
import { Button } from '@/componentes/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@/componentes/ui/sheet';
import { textos } from '@/textos';
import { aFechaHoraLocal } from '@/utilidades/zona-horaria';

import { InsigniaEstado } from './agenda-estado';
import { etiquetaFecha } from './agenda-utilidades';
import { CancelarCita } from './cita-cancelar';
import { CompletarCita } from './cita-completar';
import { accionesDe, codigoError, hrefTelefono, horarioDe, textoError } from './cita-utilidades';

const t = textos.cita;

interface Props {
  cita: CitaPersonal;
  zona: string;
  barberiaId: string;
  alCerrar: () => void;
  alReasignar: () => void;
  alCambiarServicio: () => void;
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="cuerpo text-texto-secundario">{etiqueta}</dt>
      <dd className="cuerpo-fuerte text-right text-tinta">{valor}</dd>
    </div>
  );
}

function Ficha({ cita, zona }: { cita: CitaPersonal; zona: string }) {
  const ficha = useFichaEstilo(cita.id);
  const foto = ficha.data?.urlFotoReferencia ?? cita.urlFotoReferencia;
  const ultimo = ficha.data?.ultimoServicio;
  return (
    <section aria-labelledby="ficha-estilo" className="grid gap-2">
      <h3 id="ficha-estilo" className="subtitulo text-tinta">
        {t.ficha}
      </h3>
      <p className="cuerpo text-tinta">{cita.notas?.trim() ? cita.notas : t.sinNotas}</p>
      {foto ? (
        <img
          src={urlArchivo(foto)}
          alt={t.foto}
          className="max-h-64 w-full rounded-chico border border-borde object-cover"
        />
      ) : null}
      {ficha.isError ? (
        <p className="texto-chico text-texto-secundario">{t.fichaError}</p>
      ) : ficha.data ? (
        <p className="texto-chico text-texto-secundario">
          {ultimo
            ? t.ultimoServicio(
                ultimo.servicio.nombre,
                ultimo.barbero.nombreVisible,
                etiquetaFecha(aFechaHoraLocal(ultimo.iniciaEn, zona).fecha, 'DIA'),
              )
            : t.primeraVisita}
        </p>
      ) : null}
    </section>
  );
}

export function ContenidoCita({
  cita,
  zona,
  barberiaId,
  alCerrar,
  alReasignar,
  alCambiarServicio,
}: Props) {
  const cliente = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const ausente = useCambiarEstadoCita(barberiaId);
  const acciones = accionesDe(cita.estado, cita.iniciaEn, cita.terminaEn, zona);
  const horario = horarioDe(cita, zona);
  const nombre = cita.cliente.nombre ?? textos.agenda.sinNombre;
  const telefono = cita.cliente.telefono;
  const hayAcciones =
    acciones.cerrar || acciones.reasignar || acciones.cambiarServicio || acciones.cancelar;

  // Si la cita cambió por otro lado, se recargan los datos para mostrar el estado real.
  const alFallar = (e: unknown) => {
    setError(textoError(e));
    if (codigoError(e) === 'TRANSICION_INVALIDA') void invalidarAgenda(cliente, barberiaId);
  };

  function marcarAusente() {
    setError(null);
    ausente.mutate(
      { citaId: cita.id, entrada: { estado: 'AUSENTE' } },
      {
        onSuccess: () => {
          avisarExito(t.ausenteHecho);
          alCerrar();
        },
        onError: alFallar,
      },
    );
  }

  return (
    <>
      <SheetHeader>
        <div className="flex flex-wrap items-center gap-2">
          <InsigniaEstado estado={cita.estado} />
          <MarcaClienteInsignia marca={cita.marcaCliente} />
        </div>
        <SheetTitle className="titulo-pagina">{nombre}</SheetTitle>
        <SheetDescription>{horario.texto}</SheetDescription>
      </SheetHeader>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 cuerpo text-tinta">
          <Phone aria-hidden="true" strokeWidth={1.75} className="size-4" />
          {telefono ?? t.sinTelefono}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          {telefono ? (
            <a
              href={hrefTelefono(telefono)}
              aria-label={t.llamarA(telefono)}
              className="cuerpo-fuerte inline-flex min-h-11 items-center text-tinta underline underline-offset-2"
            >
              {t.llamar}
            </a>
          ) : null}
          {cita.cliente.clave ? (
            <Link
              to={`/clientes/${encodeURIComponent(cita.cliente.clave)}`}
              className="cuerpo-fuerte inline-flex min-h-11 items-center gap-1.5 text-tinta underline underline-offset-2"
              data-testid="enlace-ficha-cliente"
            >
              <UserRound aria-hidden="true" strokeWidth={1.75} className="size-4" />
              {t.verFichaCliente}
            </Link>
          ) : null}
        </div>
      </div>
      <dl className="grid gap-2 rounded-tarjeta border border-borde bg-fondo p-4">
        <Fila etiqueta={t.servicio} valor={cita.servicio.nombre} />
        <Fila etiqueta={t.barbero} valor={cita.barbero.nombreVisible} />
        <Fila etiqueta={t.duracion} valor={t.minutos(cita.duracionReserva)} />
        <Fila etiqueta={t.precio} valor={`$${cita.precioReserva}`} />
      </dl>
      {cita.estado === 'CANCELADA' && cita.motivoCancelacion ? (
        <p className="cuerpo text-texto-secundario">
          {t.motivoCancelacion(cita.motivoCancelacion)}
        </p>
      ) : null}
      <Ficha cita={cita} zona={zona} />
      {hayAcciones || acciones.aviso ? (
        <div className="mt-auto grid gap-2 border-t border-borde pt-4">
          {acciones.aviso ? (
            <p className="texto-chico text-texto-secundario">{acciones.aviso}</p>
          ) : null}
          {error ? (
            <p role="alert" className="texto-chico text-error">
              {error}
            </p>
          ) : null}
          {acciones.cerrar ? (
            <>
              <CompletarCita
                barberiaId={barberiaId}
                citaId={cita.id}
                sugerido={cita.montoSugerido ?? cita.precioReserva}
                alTerminar={alCerrar}
                alFallar={alFallar}
              />
              <Button variant="outline" disabled={ausente.isPending} onClick={marcarAusente}>
                {t.ausente}
              </Button>
            </>
          ) : null}
          {acciones.cambiarServicio ? (
            <Button variant="outline" onClick={alCambiarServicio}>
              {t.cambiarServicio}
            </Button>
          ) : null}
          {acciones.reasignar ? (
            <Button variant="outline" onClick={alReasignar}>
              {t.reasignar}
            </Button>
          ) : null}
          {acciones.cancelar ? (
            <CancelarCita
              barberiaId={barberiaId}
              citaId={cita.id}
              alTerminar={alCerrar}
              alFallar={alFallar}
            />
          ) : null}
        </div>
      ) : null}
    </>
  );
}
