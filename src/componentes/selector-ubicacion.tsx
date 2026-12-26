// Selector de ubicacion (ADM-01, D-58, E4D.BS D-151 T10.342): mapa de OpenStreetMap con un pin
// opcional. Clic en el mapa lo pone, arrastrarlo lo ajusta y "Quitar ubicacion" lo borra. Sin pin
// se centra en Guayaquil. Opcionalmente ofrece "Usar mi ubicación actual", que pide permiso solo al
// tocar el botón. Usa Leaflet (BSD-2); las coordenadas se normalizan con wrap().
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import iconoMarcador from 'leaflet/dist/images/marker-icon.png';
import iconoMarcador2x from 'leaflet/dist/images/marker-icon-2x.png';
import sombraMarcador from 'leaflet/dist/images/marker-shadow.png';
import { LocateFixed, MapPinOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.datosBarberia;

export interface Ubicacion {
  latitud: number;
  longitud: number;
}

const GUAYAQUIL: L.LatLngTuple = [-2.1894, -79.8891];

// Con Vite, Leaflet no encuentra solo sus imagenes: se indican a mano.
function crearIcono() {
  return L.icon({
    iconUrl: iconoMarcador,
    iconRetinaUrl: iconoMarcador2x,
    shadowUrl: sombraMarcador,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41],
  });
}

function aUbicacion(punto: L.LatLng): Ubicacion {
  const { lat, lng } = punto.wrap();
  return { latitud: lat, longitud: lng };
}

interface Props {
  valor: Ubicacion | null;
  alCambiar: (ubicacion: Ubicacion | null) => void;
  ayuda?: string;
  etiqueta?: string;
  mostrarUbicacionActual?: boolean;
  alturaMapaClase?: string;
  puedeQuitar?: boolean;
}

export function SelectorUbicacion({
  valor,
  alCambiar,
  ayuda = t.ayudaUbicacion,
  etiqueta = t.ubicacionOpcional,
  mostrarUbicacionActual = false,
  alturaMapaClase = 'h-72',
  puedeQuitar = true,
}: Props) {
  const contenedor = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const marcador = useRef<L.Marker | null>(null);
  const alCambiarActual = useRef(alCambiar);
  const valorInicial = useRef(valor);
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState<string | null>(null);

  useEffect(() => {
    alCambiarActual.current = alCambiar;
  }, [alCambiar]);

  // Crea el mapa una vez y lo destruye al desmontar.
  useEffect(() => {
    const elemento = contenedor.current;
    if (!elemento) return;
    const inicial = valorInicial.current;
    const nuevo = L.map(elemento).setView(
      inicial ? [inicial.latitud, inicial.longitud] : GUAYAQUIL,
      inicial ? 16 : 12,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: t.atribucionMapa,
      maxZoom: 19,
    }).addTo(nuevo);
    nuevo.on('click', (evento: L.LeafletMouseEvent) => {
      setErrorUbicacion(null);
      alCambiarActual.current(aUbicacion(evento.latlng));
    });
    mapa.current = nuevo;
    return () => {
      nuevo.remove();
      mapa.current = null;
      marcador.current = null;
    };
  }, []);

  // Mantiene el pin igual al valor: lo crea, lo mueve o lo quita.
  useEffect(() => {
    const actual = mapa.current;
    if (!actual) return;
    if (!valor) {
      marcador.current?.remove();
      marcador.current = null;
      return;
    }
    const posicion: L.LatLngTuple = [valor.latitud, valor.longitud];
    if (marcador.current) {
      marcador.current.setLatLng(posicion);
      return;
    }
    const nuevo = L.marker(posicion, { icon: crearIcono(), draggable: true, title: t.pinMapa });
    nuevo.on('dragend', () => alCambiarActual.current(aUbicacion(nuevo.getLatLng())));
    nuevo.addTo(actual);
    marcador.current = nuevo;
  }, [valor]);

  const usarUbicacionActual = () => {
    setErrorUbicacion(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorUbicacion(t.errorUbicacionNoDisponible);
      return;
    }
    setBuscandoUbicacion(true);
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        setBuscandoUbicacion(false);
        const ubicacion: Ubicacion = {
          latitud: posicion.coords.latitude,
          longitud: posicion.coords.longitude,
        };
        mapa.current?.setView([ubicacion.latitud, ubicacion.longitud], 16);
        alCambiarActual.current(ubicacion);
      },
      (error) => {
        setBuscandoUbicacion(false);
        setErrorUbicacion(error.code === 1 ? t.errorUbicacionPermiso : t.errorUbicacionFallo);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <section aria-labelledby="titulo-ubicacion" className="grid gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titulo-ubicacion" className={cn(tipografia.textoChico, 'font-semibold text-tinta')}>
          {etiqueta}
        </h2>
        {mostrarUbicacionActual ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={buscandoUbicacion}
            aria-busy={buscandoUbicacion}
            onClick={usarUbicacionActual}
          >
            <LocateFixed aria-hidden="true" strokeWidth={1.75} className="size-4" />
            {buscandoUbicacion ? t.obteniendoUbicacion : t.usarUbicacionActual}
          </Button>
        ) : null}
      </div>
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{ayuda}</p>
      {errorUbicacion ? (
        <p role="alert" className={cn(tipografia.textoChico, 'text-error')}>
          {errorUbicacion}
        </p>
      ) : null}
      <div
        ref={contenedor}
        role="application"
        aria-label={t.altMapa}
        className={cn('z-0 w-full rounded-tarjeta border border-borde-secundario', alturaMapaClase)}
      />
      <div className="flex flex-wrap items-center gap-3">
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')} aria-live="polite">
          {valor ? t.coordenadas(valor.latitud, valor.longitud) : t.sinUbicacion}
        </p>
        {valor && puedeQuitar ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => alCambiar(null)}>
            <MapPinOff aria-hidden="true" strokeWidth={1.75} />
            {t.quitarUbicacion}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
