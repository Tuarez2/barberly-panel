// Tarjeta «Enlace para reservar» en el detalle de Personal (E4D.AA, T10.114, D-109): QR local del
// enlace público /b/:barberiaId/barbero/:perfilId, copiar enlace y descargar PNG. El origen sale de
// VITE_URL_BASE_PUBLICA; si falta o no es válido, avisa y no ofrece el enlace. No llama a la API.
import { Check, Copy, Download, Link2 } from 'lucide-react';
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
import { nombreArchivoQr, origenPublico, urlPublicaBarbero } from '@/utilidades/enlace-qr';

const t = textos.compartirBarbero;
const TAMANO_VISTA_PREVIA = 256;
const TAMANO_DESCARGA_PNG = 1024;
const MARGEN_VISTA_PREVIA = 2;
const MARGEN_DESCARGA_PNG = 4;

interface Props {
  barberiaId: string;
  perfilId: string;
  nombreBarbero: string;
}

export function TarjetaQrBarbero({ barberiaId, perfilId, nombreBarbero }: Props) {
  const origen = origenPublico(import.meta.env.VITE_URL_BASE_PUBLICA);
  const enlace = origen ? urlPublicaBarbero(origen, barberiaId, perfilId) : null;
  const [vistaPrevia, setVistaPrevia] = useState<string | null>(null);
  const [errorQr, setErrorQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [errorCopiar, setErrorCopiar] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);

  useEffect(() => {
    if (!enlace) return;
    let cancelado = false;
    void QRCode.toDataURL(enlace, {
      width: TAMANO_VISTA_PREVIA,
      margin: MARGEN_VISTA_PREVIA,
      errorCorrectionLevel: 'M',
      color: { dark: colores.claro.colorTinta, light: colores.claro.colorSuperficie },
    })
      .then((url) => {
        if (!cancelado) {
          setErrorQr(null);
          setVistaPrevia(url);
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
    if (!enlace) return;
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
    if (!enlace) return;
    setErrorQr(null);
    setDescargando(true);
    try {
      const png = await QRCode.toDataURL(enlace, {
        width: TAMANO_DESCARGA_PNG,
        margin: MARGEN_DESCARGA_PNG,
        errorCorrectionLevel: 'H',
        color: { dark: colores.claro.colorTinta, light: colores.claro.colorSuperficie },
      });
      const ancla = document.createElement('a');
      ancla.href = png;
      ancla.download = nombreArchivoQr(nombreBarbero, 'barbero');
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
    <Card role="region" aria-labelledby="titulo-enlace-barbero" data-testid="tarjeta-qr-barbero">
      <CardHeader>
        <CardTitle id="titulo-enlace-barbero" className="flex items-center gap-2">
          <Link2 aria-hidden="true" strokeWidth={1.75} className="size-5 text-texto-secundario" />
          {t.titulo}
        </CardTitle>
        <CardDescription>{t.descripcion}</CardDescription>
      </CardHeader>
      <CardContent>
        {!enlace ? (
          <p
            role="status"
            className={cn(tipografia.textoChico, 'text-texto-secundario')}
            data-testid="aviso-sin-base-publica"
          >
            {t.sinConfiguracion}
          </p>
        ) : (
          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
            <div className="shrink-0 rounded-tarjeta border border-borde bg-superficie p-3">
              {vistaPrevia ? (
                <img
                  src={urlArchivo(vistaPrevia)}
                  alt={t.altQr(nombreBarbero)}
                  width={160}
                  height={160}
                  className="size-40 rounded-chico"
                  data-testid="imagen-qr-barbero"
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
                  data-testid="enlace-publico-barbero"
                >
                  {enlace}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void copiarEnlace()}
                  data-testid="boton-copiar-enlace-barbero"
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
                  data-testid="boton-descargar-qr-barbero"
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
              {errorQr && vistaPrevia ? (
                <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
                  {errorQr}
                </p>
              ) : null}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
