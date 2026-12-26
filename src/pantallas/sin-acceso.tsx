// /sin-acceso (HU-AUT-02, D-10, E4D.BS D-151 T10.342): usuario con sesión y sin membresía
// PROPIETARIO activa que no vino de /registro. Ofrece dos opciones claras: registrar una barbería
// ("Tengo una barbería") o usar la app ("Soy cliente o barbero", con Google Play y Cerrar sesión).
import { ExternalLink, Smartphone, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';

import { ListaBarberiasCerradas } from '@/componentes/barberias-cerradas';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { useSesion } from '@/sesion/proveedor-sesion';
import { limpiarOrigenRegistro } from '@/sesion/verificacion-correo';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const URL_GOOGLE_PLAY_DEFECTO = 'https://play.google.com/store/apps/details?id=app.barlis';

function urlGooglePlay(): string {
  const configurada = import.meta.env.VITE_URL_GOOGLE_PLAY?.trim();
  return configurada && configurada.length > 0 ? configurada : URL_GOOGLE_PLAY_DEFECTO;
}

export function SinAcceso() {
  const { perfil } = useSesion();
  const [mostrarApp, setMostrarApp] = useState(false);
  const t = textos.sinAcceso;
  const cerradas = perfil?.barberiasCerradas ?? [];

  useEffect(() => {
    limpiarOrigenRegistro();
  }, []);

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.mensaje}>
      <div className="grid gap-3" data-testid="acciones-sin-acceso">
        <ListaBarberiasCerradas barberias={cerradas} />
        <Link
          to="/registrar-barberia"
          className="flex min-h-14 items-start gap-3 rounded-boton border border-borde-secundario bg-fondo p-4 text-left text-tinta transition-colors hover:bg-superficie focus-visible:ring-3 focus-visible:ring-tinta/25 focus-visible:outline-none"
        >
          <Store
            aria-hidden="true"
            strokeWidth={1.75}
            className="mt-0.5 size-5 shrink-0 text-primario"
          />
          <span className="grid gap-0.5">
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.tengoBarberia}</span>
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.tengoBarberiaAyuda}
            </span>
          </span>
        </Link>

        <button
          type="button"
          aria-expanded={mostrarApp}
          onClick={() => setMostrarApp((actual) => !actual)}
          className={cn(
            'flex min-h-14 cursor-pointer items-start gap-3 rounded-boton border p-4 text-left text-tinta transition-colors focus-visible:ring-3 focus-visible:ring-tinta/25 focus-visible:outline-none',
            mostrarApp
              ? 'border-tinta bg-superficie'
              : 'border-borde-secundario bg-fondo hover:bg-superficie',
          )}
        >
          <Smartphone
            aria-hidden="true"
            strokeWidth={1.75}
            className="mt-0.5 size-5 shrink-0 text-texto-secundario"
          />
          <span className="grid gap-0.5">
            <span className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
              {t.soyClienteOBarbero}
            </span>
            <span className={cn(tipografia.textoChico, 'text-texto-secundario')}>
              {t.soyClienteOBarberoAyuda}
            </span>
          </span>
        </button>

        {mostrarApp ? (
          <div
            className="grid gap-3 rounded-chico border border-borde bg-fondo p-4"
            data-testid="panel-app-barlis"
          >
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.usaLaApp}</p>
            <Button asChild variant="outline" className="border-borde-secundario">
              <a href={urlGooglePlay()} target="_blank" rel="noopener noreferrer">
                {t.googlePlay}
                <ExternalLink aria-hidden="true" strokeWidth={1.75} className="size-4" />
              </a>
            </Button>
          </div>
        ) : null}

        <BotonCerrarSesion variante="outline" />

        <div className="pt-1 text-center">
          <Link
            to="/cuenta"
            className={cn(
              tipografia.textoChico,
              'inline-flex min-h-10 items-center justify-center px-3 text-texto-secundario underline underline-offset-4 transition-colors hover:text-tinta focus-visible:rounded-chico focus-visible:ring-3 focus-visible:ring-tinta/25 focus-visible:outline-none',
            )}
          >
            {t.eliminarCuenta}
          </Link>
        </div>
      </div>
    </MarcoAcceso>
  );
}
