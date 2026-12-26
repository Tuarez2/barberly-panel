// Ruta /barberia/propiedad (E4D.BU, D-153, T10.350): transferir o cerrar la barbería activa.
// Transferir va primero; cerrar va segundo y es la única acción roja de la vista.
// Los bloqueos con cantidades y enlaces a Agenda o Devoluciones se muestran antes de pedir
// contraseña. Reutiliza DialogoReautenticacion sin duplicar lógica.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRightLeft, Lock, Mail } from 'lucide-react';
import { DateTime } from 'luxon';
import { useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';

import {
  CONFIRMACION_CERRAR_BARBERIA,
  esquemaCorreo,
  type EstadoCierreBarberia,
} from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import {
  cancelarTransferenciaBarberia,
  cerrarBarberia,
  claveEstadoCierre,
  crearTransferenciaBarberia,
  useEstadoCierre,
} from '@/api/propiedad';
import { AvisoError } from '@/componentes/aviso-error';
import { DialogoReautenticacion } from '@/componentes/dialogo-reautenticacion';
import { EstadoError } from '@/componentes/estado-error';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Casilla } from '@/componentes/ui/casilla';
import { Input } from '@/componentes/ui/input';
import { Skeleton } from '@/componentes/ui/skeleton';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { membresiasPropietario, useBarberiaActiva } from '@/sesion/barberia-activa';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.propiedad;
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function formatearFecha(iso: string, zonaHoraria: string): string {
  const local = DateTime.fromISO(iso, { setZone: true }).setZone(zonaHoraria);
  if (!local.isValid) return iso;
  return `${local.day} de ${MESES[local.month - 1] ?? ''} de ${local.year}`;
}

interface BloqueoItem {
  clave: string;
  texto: string;
  enlace: string;
  etiquetaEnlace: string;
}

function ListaBloqueos({ items }: { items: BloqueoItem[] }) {
  if (items.length === 0) return null;
  return (
    <div
      role="status"
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2.5 rounded-chico border border-borde-secundario bg-fondo p-4"
    >
      <p className={cn(tipografia.cuerpoFuerte, 'flex items-center gap-2 text-tinta')}>
        <AlertTriangle
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-4 shrink-0 text-acento-texto"
        />
        {t.bloqueosTitulo}
      </p>
      <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
        {items.map((item) => (
          <li
            key={item.clave}
            className="flex min-w-0 flex-wrap items-center justify-between gap-2"
          >
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>{item.texto}</span>
            <Link
              to={item.enlace}
              className={cn(
                tipografia.textoChico,
                'font-semibold text-tinta underline underline-offset-2 hover:text-primario',
              )}
            >
              {item.etiquetaEnlace}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface PropsContenido {
  barberiaId: string;
  membresiaId: string;
  zonaHoraria: string;
  estado: EstadoCierreBarberia;
}

function ContenidoPropiedad({ barberiaId, membresiaId, zonaHoraria, estado }: PropsContenido) {
  const { perfil, recargarPerfil, descartarPerfilPorFallo, guardarMembresia, olvidarUnaBarberia } =
    useSesion();
  const cliente = useQueryClient();
  const navegar = useNavigate();

  const idCorreo = useId();
  const idSeguir = useId();
  const cancelandoRef = useRef(false);

  const [correoDestino, setCorreoDestino] = useState('');
  const [errorCorreo, setErrorCorreo] = useState<string | null>(null);
  const [seguirComoBarbero, setSeguirComoBarbero] = useState(false);
  const [dialogoTransferir, setDialogoTransferir] = useState(false);
  const [dialogoCerrar, setDialogoCerrar] = useState(false);
  const [errorCancelar, setErrorCancelar] = useState<string | null>(null);

  const metodoAcceso = perfil ? almacenSesion.metodoAcceso(perfil.id) : null;
  const correoPropio = perfil?.correo ?? '';

  const mutacionCancelar = useMutation({
    mutationFn: () => cancelarTransferenciaBarberia(barberiaId),
    onSuccess: async () => {
      setErrorCancelar(null);
      toast.success(t.transferir.canceladaOk);
      await cliente.invalidateQueries({ queryKey: claveEstadoCierre(barberiaId) });
    },
    onError: (error) => {
      setErrorCancelar(mensajeDeError(error));
    },
    onSettled: () => {
      cancelandoRef.current = false;
    },
  });

  const bloqueosTransferir: BloqueoItem[] = [];
  if (estado.devolucionesAbiertas > 0) {
    bloqueosTransferir.push({
      clave: 'tr-dev',
      texto: t.bloqueoDevoluciones(estado.devolucionesAbiertas),
      enlace: '/devoluciones',
      etiquetaEnlace: t.irDevoluciones,
    });
  }
  if (estado.pagosSinConfirmar > 0) {
    bloqueosTransferir.push({
      clave: 'tr-pagos',
      texto: t.bloqueoPagosSinConfirmar(estado.pagosSinConfirmar),
      enlace: '/agenda',
      etiquetaEnlace: t.irAgenda,
    });
  }
  if (estado.citasConAnticipo > 0) {
    bloqueosTransferir.push({
      clave: 'tr-anticipo',
      texto: t.bloqueoCitasAnticipo(estado.citasConAnticipo),
      enlace: '/agenda',
      etiquetaEnlace: t.irAgenda,
    });
  }
  if (estado.propietarioAtiende && !seguirComoBarbero && estado.citasPropias > 0) {
    bloqueosTransferir.push({
      clave: 'tr-propias',
      texto: t.bloqueoCitasPropias(estado.citasPropias),
      enlace: '/agenda',
      etiquetaEnlace: t.irAgenda,
    });
  }
  const transferibleAhora = bloqueosTransferir.length === 0;

  const bloqueosCerrar: BloqueoItem[] = [];
  if (estado.citasActivas > 0) {
    bloqueosCerrar.push({
      clave: 'ce-citas',
      texto: t.bloqueoCitasActivas(estado.citasActivas),
      enlace: '/agenda',
      etiquetaEnlace: t.irAgenda,
    });
  }
  if (estado.devolucionesAbiertas > 0) {
    bloqueosCerrar.push({
      clave: 'ce-dev',
      texto: t.bloqueoDevoluciones(estado.devolucionesAbiertas),
      enlace: '/devoluciones',
      etiquetaEnlace: t.irDevoluciones,
    });
  }
  if (estado.pagosSinConfirmar > 0) {
    bloqueosCerrar.push({
      clave: 'ce-pagos',
      texto: t.bloqueoPagosSinConfirmar(estado.pagosSinConfirmar),
      enlace: '/agenda',
      etiquetaEnlace: t.irAgenda,
    });
  }
  const cerrableAhora = bloqueosCerrar.length === 0;

  const fechaLimiteCierre = formatearFecha(estado.reabrirHastaEnSiCierraHoy, zonaHoraria);

  function abrirTransferencia() {
    const limpio = correoDestino.trim().toLowerCase();
    const validado = esquemaCorreo.safeParse(limpio);
    if (!validado.success) {
      setErrorCorreo(t.transferir.correoInvalido);
      return;
    }
    if (limpio === correoPropio.trim().toLowerCase()) {
      setErrorCorreo('No puedes transferir la barbería a tu propio correo.');
      return;
    }
    setErrorCorreo(null);
    setDialogoTransferir(true);
  }

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
      {/* 1. Transferir va primero */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowRightLeft aria-hidden="true" strokeWidth={1.75} className="size-5 shrink-0" />
            {t.transferir.titulo}
          </CardTitle>
          <CardDescription>{t.transferir.subtitulo}</CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          {estado.transferenciaPendiente ? (
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3 rounded-chico border border-borde bg-fondo p-4">
              <p className={cn(tipografia.cuerpoFuerte, 'flex items-center gap-2 text-tinta')}>
                <Mail
                  aria-hidden="true"
                  strokeWidth={1.75}
                  className="size-4 shrink-0 text-acento-texto"
                />
                {t.transferir.pendienteTitulo}
              </p>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
                <p className={cn(tipografia.cuerpo, 'break-words text-tinta')}>
                  {t.transferir.pendienteCorreo(estado.transferenciaPendiente.correoDestino)}
                </p>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.transferir.pendienteVence(
                    formatearFecha(estado.transferenciaPendiente.venceEn, zonaHoraria),
                  )}
                </p>
                {estado.transferenciaPendiente.seguirComoBarbero ? (
                  <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                    {t.transferir.pendienteSigueBarbero}
                  </p>
                ) : null}
              </div>
              {errorCancelar ? <AvisoError mensaje={errorCancelar} /> : null}
              <div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full whitespace-normal py-3 text-center sm:w-auto"
                  disabled={mutacionCancelar.isPending}
                  aria-busy={mutacionCancelar.isPending}
                  onClick={() => {
                    if (cancelandoRef.current || mutacionCancelar.isPending) return;
                    cancelandoRef.current = true;
                    mutacionCancelar.mutate();
                  }}
                >
                  {mutacionCancelar.isPending
                    ? t.transferir.cancelando
                    : t.transferir.cancelarBoton}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-chico border border-borde bg-fondo p-4">
                <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                  {t.transferir.queCambiaTitulo}
                </p>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.transferir.queCambia}
                </p>
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.transferir.queSigue}
                </p>
              </div>

              <ListaBloqueos items={bloqueosTransferir} />

              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
                <label htmlFor={idCorreo} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                  {t.transferir.correoEtiqueta}
                </label>
                <Input
                  id={idCorreo}
                  type="email"
                  autoComplete="email"
                  placeholder={t.transferir.correoPlaceholder}
                  value={correoDestino}
                  aria-invalid={Boolean(errorCorreo)}
                  aria-describedby={errorCorreo ? `${idCorreo}-error` : undefined}
                  onChange={(evento) => {
                    setCorreoDestino(evento.target.value);
                    setErrorCorreo(null);
                  }}
                />
                <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.transferir.correoAyuda}
                </span>
                {errorCorreo ? (
                  <p id={`${idCorreo}-error`} className={cn(tipografia.textoChico, 'text-error')}>
                    {errorCorreo}
                  </p>
                ) : null}
              </div>

              {estado.propietarioAtiende ? (
                <div className="flex min-w-0 items-start gap-3 rounded-chico border border-borde bg-fondo p-3.5">
                  <Casilla
                    id={idSeguir}
                    checked={seguirComoBarbero}
                    onChange={(evento) => setSeguirComoBarbero(evento.target.checked)}
                  />
                  <label htmlFor={idSeguir} className="grid min-w-0 cursor-pointer gap-0.5">
                    <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                      {t.transferir.seguirComoBarbero}
                    </span>
                    <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                      {t.transferir.seguirComoBarberoAyuda}
                    </span>
                  </label>
                </div>
              ) : null}

              <div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-auto w-full whitespace-normal py-3 text-center sm:w-auto"
                  disabled={!transferibleAhora}
                  onClick={abrirTransferencia}
                >
                  {t.transferir.botonEnviar}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 2. Cerrar va segundo — única acción roja de la vista */}
      <Card className="min-w-0 border-error/40">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock aria-hidden="true" strokeWidth={1.75} className="size-5 shrink-0" />
            {t.cerrar.titulo}
          </CardTitle>
          <CardDescription>{t.cerrar.subtitulo}</CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-chico border border-borde bg-fondo p-4">
            <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.cerrar.quePasaTitulo}</p>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.cerrar.clientes}
            </p>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.cerrar.equipo}</p>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.cerrar.historial}
            </p>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.cerrar.suscripcion}
            </p>
            <p className={cn(tipografia.textoChico, 'font-semibold text-tinta')}>
              {t.cerrar.reapertura(fechaLimiteCierre, estado.diasParaReabrir)}
            </p>
          </div>

          {estado.citasPasadasSinCerrar > 0 ? (
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-chico border border-borde bg-fondo px-4 py-3">
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                {t.avisoCitasSinCerrar(estado.citasPasadasSinCerrar)}
              </p>
              <Link
                to="/agenda"
                className={cn(
                  tipografia.textoChico,
                  'font-semibold text-tinta underline underline-offset-2',
                )}
              >
                {t.irAgenda}
              </Link>
            </div>
          ) : null}

          <ListaBloqueos items={bloqueosCerrar} />

          <div>
            <Button
              type="button"
              variant="destructive"
              className="h-auto w-full whitespace-normal py-3 text-center sm:w-auto"
              disabled={!cerrableAhora}
              onClick={() => setDialogoCerrar(true)}
            >
              {t.cerrar.botonAbrir}
            </Button>
          </div>
        </CardContent>
      </Card>

      <DialogoReautenticacion
        abierto={dialogoTransferir}
        alCambiarAbierto={setDialogoTransferir}
        titulo={t.transferir.dialogoTitulo}
        descripcion={t.transferir.dialogoDescripcion(correoDestino.trim().toLowerCase())}
        correo={correoPropio}
        metodoAcceso={metodoAcceso}
        varianteBoton="default"
        etiquetaBotonCorreo={t.transferir.dialogoBotonCorreo}
        etiquetaBotonGoogle={t.transferir.dialogoBotonGoogle}
        etiquetaCargando={t.transferir.dialogoCargando}
        alConfirmar={async (sesionFirebase) => {
          await crearTransferenciaBarberia(barberiaId, {
            correoDestino: correoDestino.trim().toLowerCase(),
            seguirComoBarbero: estado.propietarioAtiende ? seguirComoBarbero : false,
            idToken: sesionFirebase.idToken,
          });
          setCorreoDestino('');
          setSeguirComoBarbero(false);
          toast.success(t.transferir.enviadaOk);
          void cliente.invalidateQueries({ queryKey: claveEstadoCierre(barberiaId) });
        }}
      />

      <DialogoReautenticacion
        abierto={dialogoCerrar}
        alCambiarAbierto={setDialogoCerrar}
        titulo={t.cerrar.dialogoTitulo}
        descripcion={t.cerrar.dialogoDescripcion}
        correo={correoPropio}
        metodoAcceso={metodoAcceso}
        palabraConfirmacion={CONFIRMACION_CERRAR_BARBERIA}
        etiquetaConfirmacion={t.cerrar.confirmacionEtiqueta}
        ayudaConfirmacion={t.cerrar.confirmacionAyuda}
        errorConfirmacionTexto={t.cerrar.confirmacionError}
        varianteBoton="destructive"
        etiquetaBotonCorreo={t.cerrar.dialogoBotonCorreo}
        etiquetaBotonGoogle={t.cerrar.dialogoBotonGoogle}
        etiquetaCargando={t.cerrar.dialogoCargando}
        alConfirmar={async (sesionFirebase) => {
          await cerrarBarberia(barberiaId, {
            confirmacion: CONFIRMACION_CERRAR_BARBERIA,
            idToken: sesionFirebase.idToken,
          });
          // Ajuste 6: limpia solo lo guardado de esta barberia y sus consultas en cache.
          olvidarUnaBarberia(barberiaId, membresiaId);
          toast.success(t.cerrar.cerradaOk);
          try {
            const actualizado = await recargarPerfil();
            const restantes = membresiasPropietario(actualizado.membresias);
            if (restantes.length === 1 && restantes[0]) {
              guardarMembresia(restantes[0].id);
              void navegar('/resumen', { replace: true });
            } else if (restantes.length > 1) {
              void navegar('/elegir-barberia', { replace: true });
            } else {
              void navegar('/sin-acceso', { replace: true });
            }
          } catch (error) {
            // La barberia ya se cerro: salir y mostrar recarga con "Reintentar" sin invitar a repetir.
            descartarPerfilPorFallo(error);
            void navegar('/', { replace: true });
          }
        }}
      />
    </div>
  );
}

export function BarberiaPropiedad() {
  const { barberiaId, membresia } = useBarberiaActiva();
  const consultaBarberia = useBarberiaGestion();
  const consultaEstado = useEstadoCierre(barberiaId);

  if (consultaEstado.isPending || !barberiaId || !membresia) {
    return (
      <Pagina titulo={t.titulo}>
        <div role="status" aria-label={t.cargando} className="grid gap-4">
          <Skeleton className="h-56 w-full" />
          <Skeleton className="h-56 w-full" />
        </div>
      </Pagina>
    );
  }

  if (consultaEstado.isError) {
    return (
      <Pagina titulo={t.titulo}>
        <EstadoError
          mensaje={`${t.errorCarga} ${mensajeDeError(consultaEstado.error)}`}
          textoReintentar={t.reintentar}
          alReintentar={() => void consultaEstado.refetch()}
        />
      </Pagina>
    );
  }

  return (
    <Pagina titulo={t.titulo}>
      <p className={cn(tipografia.cuerpo, '-mt-3 text-texto-secundario')}>{t.subtitulo}</p>
      <ContenidoPropiedad
        barberiaId={barberiaId}
        membresiaId={membresia.id}
        zonaHoraria={consultaBarberia.data?.zonaHoraria ?? 'America/Guayaquil'}
        estado={consultaEstado.data}
      />
    </Pagina>
  );
}
