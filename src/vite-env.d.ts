/// <reference types="vite/client" />

interface ImportMetaEnv {
  // URL base de la API, sin /api/v1 (.env.example).
  readonly VITE_URL_API?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
