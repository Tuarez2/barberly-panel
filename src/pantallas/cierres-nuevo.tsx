// /horarios/cierres/nuevo (ADM-07, AGE-08, AGE-09, RN-10, RN-26, D-42; nodo 23:2085): agregar un
// cierre de toda la barbería o, con ?barbero=<id>, un bloqueo o día libre de un barbero (Hueco 7).
// POST /bloqueos directo: si hay citas, HORARIO_OCUPADO abre el diálogo de choque. D-80: en
// /horarios/cierres/:bloqueoId/editar el mismo formulario edita (PATCH) el bloqueo que llega en el
// estado de la navegación desde la lista; sin él (p. ej. al recargar) se vuelve a la lista.
import { UserX } from 'lucide-react';
import { DateTime } from 'luxon';
import { type FormEvent, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { useCrearBloqueo, useEditarBloqueo } from '@/api/bloqueos';
import { useAgenda } from '@/api/citas';
import { useBarberiaGestion } from '@/api/gestion';
import { usePersonal } from '@/api/personal';
import type { Bloqueo, CrearBloqueo, EditarBloqueo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { type RangoMes, rangoMesDeFecha, SelectorFecha } from '@/componentes/selector-fecha';
import { SelectorHora } from '@/componentes/selector-hora';
import { Button } from '@/componentes/ui/button';
import { Skeleton } from '@/componentes/ui/skeleton';
import { Switch } from '@/componentes/ui/switch';
import { Textarea } from '@/componentes/ui/textarea';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';
import { hoyEnBarberia } from '@/utilidades/zona-horaria';

import { Campo } from './cierres-campo';
import { type ConfirmacionChoque, DialogoChoque } from './cierres-choque';
import {
  type CitaChoque,
  citasDeChoque,
  type ErroresCierre,
  horaInicioConservada,
  inicioTrasCitasIniciadas,
  proximoCuartoDeHora,
  type RangoCierre,
  resolverCierre,
  textoErrorCierre,
  type ValoresCierre,
  valoresDeBloqueo,
} from './cierres-utilidades';

const t = textos.cierres;
const RUTA_LISTA = '/horarios/cierres';

export function CierresNuevo() {
  const { barberiaId } = useBarberiaActiva();
  const navegar = useNavigate();
  const [parametros] = useSearchParams();
  const { bloqueoId } = useParams();
  const estadoNavegacion = useLocation().state as { bloqueo?: Bloqueo } | null;
  const barberia = useBarberiaGestion();
  const personal = usePersonal();
  const crear = useCrearBloqueo(barberiaId ?? '');
  const editar = useEditarBloqueo(barberiaId ?? '');
  const zona = barberia.data?.zonaHoraria ?? null;

  const edicion = bloqueoId !== undefined;
  const original =
    edicion && estadoNavegacion?.bloqueo?.id === bloqueoId ? estadoNavegacion.bloqueo : null;
  const guardando = crear.isPending || editar.isPending;
  const pedido = edicion ? (original?.barberoId ?? null) : parametros.get('barbero');
  const barbero = (personal.data?.datos ?? []).find(
    (elemento) => elemento.estado === 'ACTIVO' && elemento.barbero?.id === pedido,
  )?.barbero;

  const [valores, setValores] = useState<ValoresCierre | null>(null);
  const [mesAgenda, setMesAgenda] = useState<RangoMes | null>(null);
  const [intento, setIntento] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [choque, setChoque] = useState<CitaChoque[] | null>(null);
  const [pendiente, setPendiente] = useState<CrearBloqueo | EditarBloqueo | null>(null);

  const error = barberia.isError ? barberia : personal.isError ? personal : null;
  const datos: ValoresCierre | null =
    valores ??
    (zona && original ? valoresDeBloqueo(original, zona) : null) ??
    (zona && !edicion
      ? {
          todoElDia: true,
          desde: hoyEnBarberia(zona),
          hasta: hoyEnBarberia(zona),
          horaInicio: '',
          horaFin: '',
          motivo: '',
        }
      : null);

  const rangoAgenda = useMemo(() => {
    if (mesAgenda) return mesAgenda;
    if (!zona) return null;
    return rangoMesDeFecha(datos?.desde ?? hoyEnBarberia(zona), zona);
  }, [datos?.desde, mesAgenda, zona]);

  const agenda = useAgenda(barberiaId && rangoAgenda ? barberiaId : null, {
    desde: rangoAgenda?.desde,
    hasta: rangoAgenda?.hasta,
    ...(barbero ? { barberoId: barbero.id } : {}),
  });

  const citasPorFecha = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const dia of agenda.data?.dias ?? []) {
      if (dia.totalCitas > 0) mapa[dia.fecha] = dia.totalCitas;
    }
    return mapa;
  }, [agenda.data]);

  const titulo = edicion ? t.tituloEditar : t.agregar;

  if (edicion && !original) {
    return (
      <Pagina titulo={titulo}>
        <EstadoVacio
          icono={UserX}
          texto={t.cierreNoEncontrado}
          textoAccion={t.verCierres}
          alAccion={() => void navegar(RUTA_LISTA)}
        />
      </Pagina>
    );
  }
  if (error) {
    return (
      <Pagina titulo={titulo}>
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(error.error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => void error.refetch()}
        />
      </Pagina>
    );
  }
  if (!datos || !zona || !barberiaId || personal.isPending) {
    return (
      <Pagina titulo={titulo}>
        <div role="status" aria-label={t.cargandoFormulario} className="grid gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
      </Pagina>
    );
  }
  if (pedido && !barbero && !edicion) {
    return (
      <Pagina titulo={titulo}>
        <EstadoVacio
          icono={UserX}
          texto={t.barberoNoEncontrado}
          textoAccion={t.verCierres}
          alAccion={() => void navegar(RUTA_LISTA)}
        />
      </Pagina>
    );
  }

  const ahoraMs = DateTime.now().toMillis();
  const hoy = hoyEnBarberia(zona);
  const inicioConservado = horaInicioConservada(datos, original, zona);
  const proximoHoy =
    datos.todoElDia && !inicioConservado && datos.desde === hoy
      ? proximoCuartoDeHora(ahoraMs, zona)
      : null;
  const ayudaTodoElDia = inicioConservado
    ? t.ayudaInicioConservado(inicioConservado)
    : proximoHoy && proximoHoy.fecha === hoy
      ? t.ayudaTodoElDiaHoy(proximoHoy.hora)
      : t.ayudaTodoElDia;
  const puedeMoverInicio = datos.todoElDia && !inicioConservado && datos.desde === hoy;

  const errores: ErroresCierre = intento
    ? resolverCierre(datos, zona, ahoraMs, original).errores
    : {};
  const cambiar = (cambio: Partial<ValoresCierre>) => setValores({ ...datos, ...cambio });

  function construirEntrada(rango: RangoCierre): CrearBloqueo | EditarBloqueo {
    const motivo = (datos as ValoresCierre).motivo.trim();
    // Al editar no cambia el barbero; motivo vacío lo borra (null).
    return edicion
      ? { iniciaEn: rango.iniciaEn, terminaEn: rango.terminaEn, motivo: motivo || null }
      : {
          ...(barbero ? { barberoId: barbero.id } : {}),
          iniciaEn: rango.iniciaEn,
          terminaEn: rango.terminaEn,
          ...(motivo ? { motivo } : {}),
        };
  }

  function enviar(entrada: CrearBloqueo | EditarBloqueo, trasCancelar = 0) {
    setErrorGeneral(null);
    const guardar =
      edicion && bloqueoId
        ? editar.mutateAsync({ bloqueoId, entrada })
        : crear.mutateAsync(entrada as CrearBloqueo);
    return guardar
      .then(() => {
        setChoque(null);
        avisarExito(
          trasCancelar > 0 ? t.creadoTrasCancelar(trasCancelar) : edicion ? t.editado : t.creado,
        );
        void navegar(RUTA_LISTA);
      })
      .catch((e: unknown) => {
        const citas = citasDeChoque(e);
        setChoque(citas);
        if (!citas) setErrorGeneral(textoErrorCierre(e, t.erroresApi));
      });
  }

  function alEnviar(evento: FormEvent) {
    evento.preventDefault();
    setIntento(true);
    const { rango } = resolverCierre(
      datos as ValoresCierre,
      zona as string,
      DateTime.now().toMillis(),
      original,
    );
    if (!rango) return;
    const entrada = construirEntrada(rango);
    setPendiente(entrada);
    void enviar(entrada);
  }

  function alConfirmarChoque({ canceladas, moverInicioDesde }: ConfirmacionChoque) {
    const relojActualMs = DateTime.now().toMillis();
    if (moverInicioDesde && moverInicioDesde.length > 0 && pendiente?.terminaEn) {
      const propuesto = inicioTrasCitasIniciadas(
        moverInicioDesde,
        pendiente.terminaEn,
        zona as string,
        relojActualMs,
      );
      if (!propuesto) {
        setChoque(null);
        setErrorGeneral(t.errorHoySinTiempo);
        return;
      }
      const entrada = construirEntrada({ iniciaEn: propuesto.iso, terminaEn: pendiente.terminaEn });
      setPendiente(entrada);
      return enviar(entrada, canceladas);
    }
    const { errores: erroresReintento, rango } = resolverCierre(
      datos as ValoresCierre,
      zona as string,
      relojActualMs,
      original,
    );
    if (!rango) {
      setChoque(null);
      setErrorGeneral(erroresReintento.desde ?? erroresReintento.horaInicio ?? t.errorHoySinTiempo);
      return;
    }
    const entrada = construirEntrada(rango);
    setPendiente(entrada);
    return enviar(entrada, canceladas);
  }

  return (
    <Pagina titulo={edicion ? titulo : barbero ? t.tituloBarbero(barbero.nombreVisible) : titulo}>
      <form onSubmit={alEnviar} noValidate className="grid max-w-xl gap-5">
        {errorGeneral ? <AvisoError mensaje={errorGeneral} /> : null}

        <div className="flex items-center justify-between gap-4">
          <div className="grid">
            <label htmlFor="cierre-todo" className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {t.todoElDiaEtiqueta}
            </label>
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {ayudaTodoElDia}
            </span>
          </div>
          <Switch
            id="cierre-todo"
            checked={datos.todoElDia}
            onCheckedChange={(valor) => cambiar({ todoElDia: valor })}
          />
        </div>

        <Campo
          id="cierre-desde"
          etiqueta={datos.todoElDia ? t.desde : t.fecha}
          error={errores.desde}
        >
          <SelectorFecha
            id="cierre-desde"
            value={datos.desde}
            zonaHoraria={zona}
            citasPorFecha={citasPorFecha}
            alCambiarMes={setMesAgenda}
            aria-invalid={Boolean(errores.desde)}
            aria-describedby={errores.desde ? 'cierre-desde-error' : undefined}
            onChange={(fecha) =>
              cambiar({ desde: fecha, ...(datos.hasta < fecha ? { hasta: fecha } : {}) })
            }
          />
        </Campo>

        {datos.todoElDia ? (
          <Campo id="cierre-hasta" etiqueta={t.hasta} error={errores.hasta}>
            <SelectorFecha
              id="cierre-hasta"
              value={datos.hasta}
              zonaHoraria={zona}
              minFecha={datos.desde}
              citasPorFecha={citasPorFecha}
              alCambiarMes={setMesAgenda}
              aria-invalid={Boolean(errores.hasta)}
              aria-describedby={errores.hasta ? 'cierre-hasta-error' : undefined}
              onChange={(fecha) => cambiar({ hasta: fecha })}
            />
          </Campo>
        ) : (
          <div className="flex flex-wrap gap-4">
            <Campo id="cierre-inicio" etiqueta={t.horaInicio} error={errores.horaInicio}>
              <SelectorHora
                id="cierre-inicio"
                value={datos.horaInicio}
                onChange={(hora) => cambiar({ horaInicio: hora })}
                aria-invalid={Boolean(errores.horaInicio)}
                aria-describedby={errores.horaInicio ? 'cierre-inicio-error' : undefined}
              />
            </Campo>
            <Campo id="cierre-fin" etiqueta={t.horaFin} error={errores.horaFin}>
              <SelectorHora
                id="cierre-fin"
                value={datos.horaFin}
                onChange={(hora) => cambiar({ horaFin: hora })}
                aria-invalid={Boolean(errores.horaFin)}
                aria-describedby={errores.horaFin ? 'cierre-fin-error' : undefined}
              />
            </Campo>
          </div>
        )}

        <Campo id="cierre-motivo" etiqueta={t.motivo} error={errores.motivo}>
          <Textarea
            id="cierre-motivo"
            value={datos.motivo}
            aria-invalid={Boolean(errores.motivo)}
            aria-describedby={errores.motivo ? 'cierre-motivo-error' : undefined}
            onChange={(e) => cambiar({ motivo: e.target.value })}
          />
          <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
            {t.motivoAyuda}
          </span>
        </Campo>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={guardando}>
            {guardando ? t.guardando : t.guardar}
          </Button>
          <Button asChild variant="outline">
            <Link to={RUTA_LISTA}>{t.cancelar}</Link>
          </Button>
        </div>
      </form>

      {choque && pendiente?.terminaEn ? (
        <DialogoChoque
          key={choque.map((cita) => cita.id).join(',')}
          barberiaId={barberiaId}
          zona={zona}
          citas={choque}
          puedeMoverInicio={puedeMoverInicio}
          terminaEn={pendiente.terminaEn}
          alConfirmar={alConfirmarChoque}
          alCerrar={() => setChoque(null)}
        />
      ) : null}
    </Pagina>
  );
}
