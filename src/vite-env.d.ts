/// <reference types="vite/client" />

interface ImportMetaEnv {
  // URL base de la API, sin /api/v1 (.env.example).
  readonly VITE_URL_API?: string;
  // Correo opcional de privacidad mostrado en /eliminar-cuenta (D-56).
  readonly VITE_CORREO_PRIVACIDAD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
