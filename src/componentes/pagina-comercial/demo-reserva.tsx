import { CalendarDays, Check, Clock, Scissors } from 'lucide-react';
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { textosParaBarberias } from '@/textos/para-barberias';

const t = textosParaBarberias.demostracion;
type Servicio = (typeof t.servicios)[number];
type Hora = (typeof t.horarios)[number];

export function DemoReserva() {
  const [servicio, setServicio] = useState<Servicio>(t.servicios[0]);
  const [hora, setHora] = useState<Hora>(t.horarios[1]);
  const [confirmada, setConfirmada] = useState(false);
  const id = useId();
  const tituloReserva = useRef<HTMLHeadingElement>(null);
  const enfocar = useRef(false);

  useEffect(() => {
    if (enfocar.current) {
      enfocar.current = false;
      tituloReserva.current?.focus({ preventScroll: true });
    }
  }, [confirmada]);

  const confirmar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    enfocar.current = true;
    setConfirmada(true);
  };

  const reiniciar = () => {
    setServicio(t.servicios[0]);
    setHora(t.horarios[1]);
    enfocar.current = true;
    setConfirmada(false);
  };

  return (
    <div className="comercial-demo">
      <div className="comercial-demo-reserva">
        <div className="comercial-demo-encabezado">
          <Scissors size={19} strokeWidth={1.75} aria-hidden="true" />
          <p>{t.barberia}</p>
        </div>
        {confirmada ? (
          <>
            <h3 tabIndex={-1} ref={tituloReserva} className="comercial-confirmacion">
              {t.confirmada}
            </h3>
            <div className="comercial-demo-ticket">
              <strong>{hora}</strong>
              <p>
                {servicio.nombre} · {servicio.duracion}
              </p>
              <div>
                <span>{t.barbero}</span>
                <span>{servicio.precio}</span>
              </div>
            </div>
            <Button type="button" variant="outline" onClick={reiniciar}>
              {t.repetir}
            </Button>
          </>
        ) : (
          <>
            <h3 tabIndex={-1} ref={tituloReserva}>
              {t.reserva}
            </h3>
            <form className="comercial-demo-formulario" onSubmit={confirmar}>
              <fieldset>
                <legend>{t.servicio}</legend>
                <div className="comercial-opciones-servicio">
                  {t.servicios.map((opcion) => (
                    <OpcionReserva
                      key={opcion.nombre}
                      nombre={`${id}-servicio`}
                      seleccionada={servicio === opcion}
                      alElegir={() => setServicio(opcion)}
                    >
                      <span>{opcion.nombre}</span>
                      <small>
                        {opcion.duracion} · {opcion.precio}
                      </small>
                    </OpcionReserva>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>{t.hora}</legend>
                <div className="comercial-opciones-hora">
                  {t.horarios.map((opcion) => (
                    <OpcionReserva
                      key={opcion}
                      nombre={`${id}-hora`}
                      seleccionada={hora === opcion}
                      alElegir={() => setHora(opcion)}
                    >
                      {opcion}
                    </OpcionReserva>
                  ))}
                </div>
              </fieldset>
              <Button type="submit">{t.confirmar}</Button>
            </form>
          </>
        )}
      </div>
      <div className="comercial-demo-agenda" data-tema="oscuro">
        <div className="comercial-demo-encabezado">
          <CalendarDays size={19} strokeWidth={1.75} aria-hidden="true" />
          <p>{t.hoy}</p>
        </div>
        <h3>{t.agenda}</h3>
        <ol className="comercial-turnos" aria-label={t.hoy}>
          <Turno {...t.otrasCitas[0]} />
          {confirmada ? (
            <Turno hora={hora} servicio={servicio.nombre} estado={t.reservada} nuevo />
          ) : (
            <li className="comercial-turno-pendiente">
              <Clock size={18} strokeWidth={1.75} aria-hidden="true" />
              {t.pendiente}
            </li>
          )}
          <Turno {...t.otrasCitas[1]} />
        </ol>
      </div>
      <p className="sr-only" role="status">
        {confirmada ? t.actualizada(hora) : ''}
      </p>
    </div>
  );
}

function OpcionReserva({
  nombre,
  seleccionada,
  alElegir,
  children,
}: {
  nombre: string;
  seleccionada: boolean;
  alElegir: () => void;
  children: ReactNode;
}) {
  return (
    <label className="comercial-opcion">
      <input
        className="sr-only"
        name={nombre}
        type="radio"
        checked={seleccionada}
        onChange={alElegir}
      />
      <span className="comercial-opcion-texto">{children}</span>
    </label>
  );
}

function Turno({
  hora,
  servicio,
  estado,
  nuevo = false,
}: {
  hora: string;
  servicio: string;
  estado: string;
  nuevo?: boolean;
}) {
  return (
    <li className={nuevo ? 'comercial-turno comercial-turno-nuevo' : 'comercial-turno'}>
      <time dateTime={hora}>{hora}</time>
      <div>
        <strong>{servicio}</strong>
        <p>{nuevo ? t.cliente : estado}</p>
      </div>
      {nuevo ? (
        <span className="comercial-turno-estado">
          <Check size={15} strokeWidth={2} aria-hidden="true" />
          {estado}
        </span>
      ) : null}
    </li>
  );
}
