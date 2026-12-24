/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// Las pruebas corren siempre en UTC (como el CI) para detectar horas formateadas sin zona horaria.
if (process.env.VITEST) {
  process.env.TZ = 'UTC';
}

// D-10: panel del propietario. El alias @ apunta a src/, igual que en components.json.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    // Memoria acotada: dos procesos fuera del CI.
    ...(process.env.CI ? {} : { maxWorkers: 2 }),
    environment: 'jsdom',
    include: ['src/**/*.prueba.{ts,tsx}'],
    setupFiles: ['./src/pruebas/configurar-pruebas.ts'],
    // tema.prueba.ts lee estilos.css?raw; sin esto Vitest lo reemplaza por un texto vacio.
    css: { include: [/estilos\.css/] },
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
