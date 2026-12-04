// Selector de ubicacion (ADM-01, D-58): mapa de OpenStreetMap con un pin opcional. Clic en el mapa lo
// pone, arrastrarlo lo ajusta y "Quitar ubicacion" lo borra. Sin pin se centra en Guayaquil.
import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import iconoMarcador from 'leaflet/dist/images/marker-icon.png';
import iconoMarcador2x from 'leaflet/dist/images/marker-icon-2x.png';
import sombraMarcador from 'leaflet/dist/images/marker-shadow.png';
import { MapPinOff } from 'lucide-react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';

import { Button } from '@/componentes/ui/button';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.datosBarberia;

export interface Ubicacion {
  latitud: number;
  longitud: number;
}

const GUAYAQUIL: [number, number] = [-2.1894, -79.8891];

// Con Vite, Leaflet no encuentra solo sus imagenes: se indican a mano.
const icono = L.icon({
  iconUrl: iconoMarcador,
  iconRetinaUrl: iconoMarcador2x,
  shadowUrl: sombraMarcador,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function PonerPin({ alElegir }: { alElegir: (ubicacion: Ubicacion) => void }) {
  useMapEvents({
    click: (evento) => alElegir({ latitud: evento.latlng.lat, longitud: evento.latlng.lng }),
  });
  return null;
}

interface Props {
  valor: Ubicacion | null;
  alCambiar: (ubicacion: Ubicacion | null) => void;
}

export function SelectorUbicacion({ valor, alCambiar }: Props) {
  return (
    <section aria-labelledby="titulo-ubicacion" className="grid gap-3">
      <h2 id="titulo-ubicacion" className={cn(tipografia.subtitulo, 'text-tinta')}>
        {t.ubicacion}
      </h2>
      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.ayudaUbicacion}</p>
      <MapContainer
        center={valor ? [valor.latitud, valor.longitud] : GUAYAQUIL}
        zoom={valor ? 16 : 12}
        aria-label={t.altMapa}
        className="z-0 h-72 w-full rounded-tarjeta border border-borde"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution={t.atribucionMapa}
          maxZoom={19}
        />
        <PonerPin alElegir={alCambiar} />
        {valor ? (
          <Marker
            position={[valor.latitud, valor.longitud]}
            icon={icono}
            draggable
            title={t.pinMapa}
            eventHandlers={{
              dragend: (evento) => {
                const { lat, lng } = (evento.target as L.Marker).getLatLng();
                alCambiar({ latitud: lat, longitud: lng });
              },
            }}
          />
        ) : null}
      </MapContainer>
      <div className="flex flex-wrap items-center gap-3">
        <p className={cn(tipografia.textoChico, 'text-texto-secundario')} aria-live="polite">
          {valor ? t.coordenadas(valor.latitud, valor.longitud) : t.sinUbicacion}
        </p>
        {valor ? (
          <Button type="button" variant="ghost" onClick={() => alCambiar(null)}>
            <MapPinOff aria-hidden="true" strokeWidth={1.75} />
            {t.quitarUbicacion}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
