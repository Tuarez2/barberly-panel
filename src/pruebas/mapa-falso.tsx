// Sustituto de leaflet y react-leaflet en las pruebas (jsdom no dibuja mapas): el mapa es un div que
// reenvia clics y el marcador expone el arrastre. Las pruebas usan `mapaFalso`.
import type { ReactNode } from 'react';

type Evento = { latlng: { lat: number; lng: number } };

const manejadores: { clic?: (evento: Evento) => void } = {};

export const mapaFalso = {
  clic(lat: number, lng: number) {
    manejadores.clic?.({ latlng: { lat, lng } });
  },
};

export const icon = () => ({});
export default { icon };

export function MapContainer({
  children,
  'aria-label': etiqueta,
}: {
  children: ReactNode;
  'aria-label'?: string;
}) {
  return (
    <div role="application" aria-label={etiqueta}>
      {children}
    </div>
  );
}

// La atribucion real es HTML constante; aqui se parsea con DOMParser para no usar innerHTML.
export function TileLayer({ attribution, url }: { attribution: string; url: string }) {
  const enlace = new DOMParser().parseFromString(attribution, 'text/html').querySelector('a');
  return (
    <div data-testid="mosaicos" data-url={url}>
      {enlace ? <a href={enlace.getAttribute('href') ?? undefined}>{enlace.textContent}</a> : null}
    </div>
  );
}

export function useMapEvents(eventos: { click: (evento: Evento) => void }) {
  manejadores.clic = eventos.click;
  return null;
}

type Arrastre = { target: { getLatLng: () => { lat: number; lng: number } } };

export function Marker({
  position,
  eventHandlers,
}: {
  position: [number, number];
  eventHandlers: { dragend: (evento: Arrastre) => void };
}) {
  return (
    <button
      type="button"
      data-testid="pin"
      onClick={() =>
        eventHandlers.dragend({
          target: { getLatLng: () => ({ lat: position[0] - 0.01, lng: position[1] + 0.01 }) },
        })
      }
    >
      pin
    </button>
  );
}
