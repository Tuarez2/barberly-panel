// Firebase Authentication del panel (D-40): solo identifica a la persona. La configuracion es publica
// (va en el navegador); la sesion es la de la API (D-12), por eso Firebase guarda la suya solo en
// memoria y se cierra tras el canje.
import { initializeApp } from 'firebase/app';
import {
  type Auth,
  browserPopupRedirectResolver,
  initializeAuth,
  inMemoryPersistence,
} from 'firebase/auth';

export const configuracionFirebase = {
  apiKey: 'AIzaSyChH9-mbM6YiTG5zQZGV7EyLG-w4CWaoQo',
  authDomain: 'barberly-f9a2b.firebaseapp.com',
  projectId: 'barberly-f9a2b',
  storageBucket: 'barberly-f9a2b.firebasestorage.app',
  messagingSenderId: '735798237409',
  appId: '1:735798237409:web:fcd41f40eb63457606bfa0',
} as const;

let autenticacion: Auth | null = null;

// Se crea al primer uso: abrir el panel con una sesion guardada no carga nada de Firebase.
export function autenticacionFirebase(): Auth {
  if (!autenticacion) {
    autenticacion = initializeAuth(initializeApp(configuracionFirebase), {
      persistence: inMemoryPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
    // Correos de verificacion y de recuperacion en español.
    autenticacion.languageCode = 'es';
  }
  return autenticacion;
}
