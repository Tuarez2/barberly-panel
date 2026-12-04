# Barberly — panel web del propietario

Panel web del propietario de Barberly (React + Vite + Tailwind CSS + shadcn/ui). También publica las páginas legales `/terminos` y `/privacidad` (D-53). La documentación del proyecto vive en `barberly-api/docs/`.

## Requisitos

- Node.js 26 (`nvm use` lee `.nvmrc`).
- La API (`barberly-api`) corriendo en local.

## Instalación y desarrollo local

```bash
nvm use
npm install
cp .env.example .env
```

Arrancar el servidor de desarrollo en tu computador:

```bash
npm run dev
```

### Pruebas con la app móvil en el teléfono

Para que la app móvil (`barberly-movil`) pueda abrir `/terminos`, `/privacidad` y el enlace de **"Tengo una barbería"** desde el teléfono en tu red local, arranca el panel escuchando en la red local:

```bash
npm run dev -- --host
```

Luego configura `EXPO_PUBLIC_URL_PANEL` en el `.env` de `barberly-movil` con la IP local de tu laptop y el puerto de Vite (por ejemplo, `http://192.168.1.10:5173`).

## Verificación

```bash
npm run formato
npx prettier --check .
npm run lint
npm run typecheck
npm run test
```
