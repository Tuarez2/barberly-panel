// /clientes-inactivos (E4D.B, T10.8, ADM-11, PNL-02, D-69): clientes sin cita reciente ni turno
// próximo según su frecuencia habitual, con orden "Recién vencidos" (defecto) o "Más días sin venir"
// y diálogo de WhatsApp con mensaje precargado y editable antes de abrir wa.me.
import { ChevronLeft, ChevronRight, MessageCircle, UserCheck } from 'lucide-react';
import { DateTime } from 'luxon';
import { type FormEvent, useRef, useState } from 'react';
import { Link } from 'react-router';

import { urlWhatsapp, useClientesInactivos } from '@/api/clientes-inactivos';
import type { ClienteInactivo, OrdenClientesInactivos } from '@/api/contrato';
import { useBarberiaGestion } from '@/api/gestion';
import { Chip } from '@/componentes/chip';
import { EstadoError } from '@/componentes/estado-error';
import { EstadoVacio } from '@/componentes/estado-vacio';
import { Pagina } from '@/componentes/pagina';
import { Badge } from '@/componentes/ui/badge';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/componentes/ui/dialog';
import { Label } from '@/componentes/ui/label';
import { Skeleton } from '@/componentes/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/componentes/ui/table';
import { Textarea } from '@/componentes/ui/textarea';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';
import { useModoMenu } from '@/utilidades/usar-modo-menu';

const t = textos.clientesInactivos;
const MESES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
] as const;

function formatearFechaLocal(iso: string, zonaHoraria: string): string {
  const local = DateTime.fromISO(iso, { zone: zonaHoraria });
  if (!local.isValid) return iso;
  return `${local.day} ${MESES[local.month - 1] ?? ''} ${local.year}`;
}

export function ClientesInactivos() {
  const { membresia } = useBarberiaActiva();
  const barberia = useBarberiaGestion().data;
  const zonaHoraria = barberia?.zonaHoraria ?? 'America/Guayaquil';
  const nombreBarberia = barberia?.nombre ?? membresia?.barberia.nombre ?? textos.marca.nombre;
  const modo = useModoMenu();

  const [pagina, setPagina] = useState(1);
  const [orden, setOrden] = useState<OrdenClientesInactivos>('recientes');
  const [clienteWhatsapp, setClienteWhatsapp] = useState<ClienteInactivo | null>(null);
  const [mensaje, setMensaje] = useState('');
  const origen = useRef<HTMLElement | null>(null);

  const consulta = useClientesInactivos(pagina, orden);

  const cambiarOrden = (nuevo: OrdenClientesInactivos) => {
    if (nuevo === orden) return;
    setOrden(nuevo);
    setPagina(1);
  };

  const abrirWhatsapp = (cliente: ClienteInactivo) => {
    if (!cliente.telefono) return;
    origen.current = document.activeElement as HTMLElement | null;
    setClienteWhatsapp(cliente);
    setMensaje(t.dialogoWhatsapp.mensajeInicial(cliente.nombre, nombreBarberia));
  };

  const cerrarWhatsapp = () => {
    setClienteWhatsapp(null);
    setMensaje('');
    requestAnimationFrame(() => origen.current?.focus());
  };

  const enviarWhatsapp = (evento: FormEvent) => {
    evento.preventDefault();
    if (!clienteWhatsapp?.telefono) return;
    const url = urlWhatsapp(clienteWhatsapp.telefono, mensaje);
    window.open(url, '_blank', 'noopener,noreferrer');
    cerrarWhatsapp();
  };

  const total = consulta.data?.meta.total ?? 0;
  const limite = consulta.data?.meta.limite ?? 20;
  const totalPaginas = Math.max(1, Math.ceil(total / limite));
  const clientes = consulta.data?.datos ?? [];

  const controlesOrden = (
    <div
      role="group"
      aria-label={t.ordenEtiqueta}
      className="flex flex-wrap items-center gap-2"
      data-testid="selector-orden-inactivos"
    >
      <Chip
        etiqueta={t.ordenes.recientes}
        seleccionado={orden === 'recientes'}
        alPresionar={() => cambiarOrden('recientes')}
        data-testid="orden-recientes"
      />
      <Chip
        etiqueta={t.ordenes.mas_dias}
        seleccionado={orden === 'mas_dias'}
        alPresionar={() => cambiarOrden('mas_dias')}
        data-testid="orden-mas-dias"
      />
    </div>
  );

  let contenido: React.ReactNode;
  if (consulta.isError) {
    contenido = (
      <EstadoError
        mensaje={t.error}
        textoReintentar={t.reintentar}
        alReintentar={() => void consulta.refetch()}
      />
    );
  } else if (consulta.isPending) {
    contenido = (
      <div className="grid gap-3" aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-16 w-full" />
        ))}
      </div>
    );
  } else if (clientes.length === 0) {
    contenido = <EstadoVacio icono={UserCheck} texto={t.vacio} />;
  } else {
    contenido = (
      <>
        {modo === 'movil' ? (
          <ul className="grid gap-3">
            {clientes.map((cliente) => (
              <li key={cliente.clave}>
                <Card className="py-4">
                  <CardContent className="grid gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/clientes/${encodeURIComponent(cliente.clave)}`}
                          aria-label={t.verFicha(cliente.nombre)}
                          className={cn(
                            tipografia.cuerpoFuerte,
                            'inline-flex min-h-11 max-w-full items-center truncate text-tinta underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring',
                          )}
                          data-testid={`ficha-${cliente.clave}`}
                        >
                          {cliente.nombre}
                        </Link>
                        <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                          {formatearFechaLocal(cliente.ultimoCorte.fecha, zonaHoraria)} ·{' '}
                          {cliente.ultimoCorte.servicio.nombre}
                        </p>
                      </div>
                      <Badge variant="aviso" className="shrink-0 tabular-nums">
                        {t.diasSinVenir(cliente.diasSinVenir)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                        {t.columnas.barberoHabitual}:{' '}
                        <span className="text-tinta">{cliente.barberoHabitual.nombreVisible}</span>{' '}
                        · {t.intervaloHabitual(cliente.intervaloDias)}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!cliente.telefono}
                        onClick={() => abrirWhatsapp(cliente)}
                        data-testid={`whatsapp-${cliente.clave}`}
                      >
                        <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {cliente.telefono ? t.whatsapp : t.sinTelefono}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <Card className="overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.columnas.cliente}</TableHead>
                  <TableHead>{t.columnas.ultimoCorte}</TableHead>
                  <TableHead>{t.columnas.diasSinVenir}</TableHead>
                  <TableHead>{t.columnas.barberoHabitual}</TableHead>
                  <TableHead className="text-right">{t.columnas.accion}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientes.map((cliente) => (
                  <TableRow key={cliente.clave} data-testid={`fila-inactivo-${cliente.clave}`}>
                    <TableCell className="font-medium text-tinta">
                      <Link
                        to={`/clientes/${encodeURIComponent(cliente.clave)}`}
                        aria-label={t.verFicha(cliente.nombre)}
                        className="inline-flex min-h-11 items-center text-tinta underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
                        data-testid={`ficha-${cliente.clave}`}
                      >
                        {cliente.nombre}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="block text-tinta">
                        {formatearFechaLocal(cliente.ultimoCorte.fecha, zonaHoraria)}
                      </span>
                      <span className={cn(tipografia.textoChico, 'block text-texto-secundario')}>
                        {cliente.ultimoCorte.servicio.nombre}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="aviso" className="tabular-nums">
                        {t.diasSinVenir(cliente.diasSinVenir)}
                      </Badge>
                      <span
                        className={cn(tipografia.textoChico, 'mt-1 block text-texto-secundario')}
                      >
                        {t.intervaloHabitual(cliente.intervaloDias)}
                      </span>
                    </TableCell>
                    <TableCell className="text-tinta">
                      {cliente.barberoHabitual.nombreVisible}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!cliente.telefono}
                        onClick={() => abrirWhatsapp(cliente)}
                        data-testid={`whatsapp-${cliente.clave}`}
                      >
                        <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.75} />
                        {cliente.telefono ? t.whatsapp : t.sinTelefono}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {totalPaginas > 1 ? (
          <nav
            aria-label={t.paginacionEtiqueta}
            className="flex items-center justify-between gap-3"
          >
            <p className={cn(tipografia.textoChico, 'text-texto-secundario tabular-nums')}>
              {t.pagina(pagina, totalPaginas)}
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagina <= 1}
                onClick={() => setPagina((actual) => Math.max(1, actual - 1))}
              >
                <ChevronLeft aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t.anterior}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={pagina >= totalPaginas}
                onClick={() => setPagina((actual) => Math.min(totalPaginas, actual + 1))}
              >
                {t.siguiente}
                <ChevronRight aria-hidden="true" className="size-4" strokeWidth={1.75} />
              </Button>
            </div>
          </nav>
        ) : null}
      </>
    );
  }

  return (
    <Pagina titulo={t.titulo} acciones={controlesOrden} ancho="ancho">
      <p className={cn(tipografia.cuerpo, '-mt-4 text-texto-secundario')}>{t.subtitulo}</p>
      {contenido}

      <Dialog
        open={clienteWhatsapp !== null}
        onOpenChange={(abierto) => {
          if (!abierto) cerrarWhatsapp();
        }}
      >
        <DialogContent>
          <form onSubmit={enviarWhatsapp} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>
                {clienteWhatsapp ? t.dialogoWhatsapp.titulo(clienteWhatsapp.nombre) : ''}
              </DialogTitle>
              <DialogDescription>{t.dialogoWhatsapp.descripcion}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="mensaje-whatsapp">{t.dialogoWhatsapp.mensajeEtiqueta}</Label>
              <Textarea
                id="mensaje-whatsapp"
                rows={4}
                value={mensaje}
                onChange={(evento) => setMensaje(evento.target.value)}
                data-testid="campo-mensaje-whatsapp"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={cerrarWhatsapp}>
                {t.dialogoWhatsapp.cancelar}
              </Button>
              <Button
                type="submit"
                disabled={mensaje.trim().length === 0}
                data-testid="boton-abrir-whatsapp"
              >
                <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t.dialogoWhatsapp.abrir}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Pagina>
  );
}
