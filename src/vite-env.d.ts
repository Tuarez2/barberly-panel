/// <reference types="vite/client" />

interface ImportMetaEnv {
  // URL base de la API, sin /api/v1 (.env.example).
  readonly VITE_URL_API?: string;
  // Correo opcional de privacidad mostrado en /eliminar-cuenta (D-56).
  readonly VITE_CORREO_PRIVACIDAD?: string;
  // Enlace opcional a Google Play mostrado en /b/:barberiaId (D-82).
  readonly VITE_URL_GOOGLE_PLAY?: string;
  // Origen público del panel usado en los enlaces y QR de los barberos (D-109).
  readonly VITE_URL_BASE_PUBLICA?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
