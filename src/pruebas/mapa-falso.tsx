// Sustituto de leaflet en las pruebas (jsdom no dibuja mapas): escribe en el contenedor los mosaicos
// con su atribucion y un boton por pin. Las pruebas usan `mapaFalso`.
type Punto = { lat: number; lng: number };
type PuntoEnvuelto = Punto & { wrap: () => Punto };

const envolver = (lat: number, lng: number): PuntoEnvuelto => {
  const punto = { lat, lng, wrap: () => ({ lat, lng: ((((lng + 180) % 360) + 360) % 360) - 180 }) };
  return punto;
};

const estado: { clic?: (evento: { latlng: PuntoEnvuelto }) => void } = {};

export const mapaFalso = {
  clic(lat: number, lng: number) {
    estado.clic?.({ latlng: envolver(lat, lng) });
  },
};

function mapaFalsoLeaflet(contenedor: HTMLElement) {
  const mapa = {
    contenedor,
    setView: () => mapa,
    on: (evento: string, manejador: (evento: { latlng: PuntoEnvuelto }) => void) => {
      if (evento === 'click') estado.clic = manejador;
      return mapa;
    },
    remove: () => {
      contenedor.replaceChildren();
      estado.clic = undefined;
    },
  };
  return mapa;
}

type MapaFalso = ReturnType<typeof mapaFalsoLeaflet>;

function capaFalsa(url: string, opciones: { attribution: string }) {
  return {
    addTo(mapa: MapaFalso) {
      const capa = document.createElement('div');
      capa.dataset.testid = 'mosaicos';
      capa.setAttribute('data-testid', 'mosaicos');
      capa.dataset.url = url;
      // La atribucion real es HTML constante; aqui solo se copia su enlace.
      const enlace = new DOMParser()
        .parseFromString(opciones.attribution, 'text/html')
        .querySelector('a');
      if (enlace) {
        const copia = document.createElement('a');
        copia.href = enlace.getAttribute('href') ?? '';
        copia.textContent = enlace.textContent;
        capa.append(copia);
      }
      mapa.contenedor.append(capa);
      return this;
    },
  };
}

function marcadorFalso(posicion: [number, number]) {
  let actual = posicion;
  let alArrastrar: () => void = () => undefined;
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.setAttribute('data-testid', 'pin');
  boton.textContent = 'pin';
  // Simula arrastrar el pin 0.01 grados al sureste.
  boton.addEventListener('click', () => {
    actual = [actual[0] - 0.01, actual[1] + 0.01];
    alArrastrar();
  });
  const marcador = {
    on: (_evento: string, manejador: () => void) => {
      alArrastrar = manejador;
      return marcador;
    },
    addTo: (mapa: MapaFalso) => {
      mapa.contenedor.append(boton);
      return marcador;
    },
    setLatLng: (nueva: [number, number]) => {
      actual = nueva;
      return marcador;
    },
    getLatLng: () => envolver(actual[0], actual[1]),
    remove: () => boton.remove(),
  };
  return marcador;
}

const L = {
  icon: () => ({}),
  map: mapaFalsoLeaflet,
  tileLayer: capaFalsa,
  marker: marcadorFalso,
};

export default L;
