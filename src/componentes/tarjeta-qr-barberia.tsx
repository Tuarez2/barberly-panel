// Tarjeta "Comparte tu barbería" en /barberia (E4D.G, T10.32, D-82):
// Genera el código QR del enlace público /b/:barberiaId, permite copiar el enlace y descargar
// un PNG de alta resolución (1024x1024) listo para imprimir en el local.
import { Check, Copy, Download, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { urlArchivo } from '@/api/cliente';
import { avisarExito } from '@/componentes/avisos';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Skeleton } from '@/componentes/ui/skeleton';
import { tipografia } from '@/tema';
import { colores } from '@/tema/colores';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.compartirBarberia;
const TAMANO_VISTA_PREVIA = 256;
const TAMANO_DESCARGA_PNG = 1024;
const MARGEN_VISTA_PREVIA = 2;
const MARGEN_DESCARGA_PNG = 4;

function urlPublicaBarberia(barberiaId: string, origen?: string): string {
  const base =
    origen ??
    (typeof window !== 'undefined' && window.location.origin ? window.location.origin : '');
  return `${base.replace(/\/+$/, '')}/b/${encodeURIComponent(barberiaId)}`;
}

function nombreArchivoQr(nombreBarberia: string): string {
  const limpio = nombreBarberia
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `qr-barlis-${limpio || 'barberia'}.png`;
}

interface Props {
  barberiaId: string;
  nombreBarberia: string;
}

export function TarjetaQrBarberia({ barberiaId, nombreBarberia }: Props) {
  const enlace = urlPublicaBarberia(barberiaId);
  const [dataUrlPreview, setDataUrlPreview] = useState<string | null>(null);
  const [errorQr, setErrorQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [errorCopiar, setErrorCopiar] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    void QRCode.toDataURL(enlace, {
      width: TAMANO_VISTA_PREVIA,
      margin: MARGEN_VISTA_PREVIA,
      errorCorrectionLevel: 'M',
      color: {
        dark: colores.claro.colorTinta,
        light: colores.claro.colorSuperficie,
      },
    })
      .then((url) => {
        if (!cancelado) {
          setErrorQr(null);
          setDataUrlPreview(url);
        }
      })
      .catch(() => {
        if (!cancelado) setErrorQr(t.errorQr);
      });
    return () => {
      cancelado = true;
    };
  }, [enlace]);

  async function copiarEnlace() {
    setErrorCopiar(null);
    try {
      if (!navigator.clipboard?.writeText) {
        setErrorCopiar(t.errorCopiar);
        return;
      }
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      avisarExito(t.copiado);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErrorCopiar(t.errorCopiar);
    }
  }

  async function descargarPng() {
    setErrorQr(null);
    setDescargando(true);
    try {
      const png = await QRCode.toDataURL(enlace, {
        width: TAMANO_DESCARGA_PNG,
        margin: MARGEN_DESCARGA_PNG,
        errorCorrectionLevel: 'H',
        color: {
          dark: colores.claro.colorTinta,
          light: colores.claro.colorSuperficie,
        },
      });
      const ancla = document.createElement('a');
      ancla.href = png;
      ancla.download = nombreArchivoQr(nombreBarberia);
      document.body.appendChild(ancla);
      ancla.click();
      ancla.remove();
    } catch {
      setErrorQr(t.errorQr);
    } finally {
      setDescargando(false);
    }
  }

  return (
    <Card className="lg:col-span-2" data-testid="tarjeta-qr-barberia">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <QrCode aria-hidden="true" strokeWidth={1.75} className="size-5 text-texto-secundario" />
          {t.titulo}
        </CardTitle>
        <CardDescription>{t.descripcion}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <div className="shrink-0 rounded-tarjeta border border-borde bg-superficie p-3">
          {dataUrlPreview ? (
            <img
              src={urlArchivo(dataUrlPreview)}
              alt={t.altQr(nombreBarberia)}
              width={160}
              height={160}
              className="size-40 rounded-chico"
              data-testid="imagen-qr-barberia"
            />
          ) : errorQr ? (
            <div className="flex size-40 items-center justify-center text-center">
              <p className={cn(tipografia.textoChico, 'text-error')}>{errorQr}</p>
            </div>
          ) : (
            <Skeleton className="size-40 rounded-chico" />
          )}
        </div>

        <div className="grid min-w-0 flex-1 gap-3">
          <div className="grid gap-1">
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.enlaceEtiqueta}
            </span>
            <p
              className={cn(
                tipografia.textoChico,
                'truncate rounded-chico border border-borde bg-fondo px-3 py-2 font-mono text-tinta',
              )}
              data-testid="enlace-publico-barberia"
            >
              {enlace}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => void copiarEnlace()}
              data-testid="boton-copiar-enlace-qr"
            >
              {copiado ? (
                <Check aria-hidden="true" strokeWidth={1.75} className="size-4" />
              ) : (
                <Copy aria-hidden="true" strokeWidth={1.75} className="size-4" />
              )}
              {copiado ? t.copiado : t.copiar}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={descargando}
              aria-busy={descargando}
              onClick={() => void descargarPng()}
              data-testid="boton-descargar-qr"
            >
              <Download aria-hidden="true" strokeWidth={1.75} className="size-4" />
              {descargando ? t.descargandoQr : t.descargarQr}
            </Button>
          </div>

          {errorCopiar ? (
            <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
              {errorCopiar}
            </p>
          ) : null}
          {errorQr && dataUrlPreview ? (
            <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
              {errorQr}
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
