# Barlis — panel web del propietario

> Nombre comercial: **Barlis** (D-79). Los nombres internos (repositorios `barberly-*`, carpeta `Barberly/`, paquetes, claves de almacenamiento y variables) no cambian.

Panel web del propietario de Barlis (React + Vite + Tailwind CSS + shadcn/ui). También publica las páginas legales `/terminos`, `/privacidad` y `/eliminar-cuenta` (D-53, D-56). La documentación del proyecto vive en `api/docs/`.

## Requisitos

- Node.js 26 (`nvm use` lee `.nvmrc`).
- La API (`barberly-api`) corriendo en local, con el origen del panel incluido en `ORIGENES_CORS`.

## Instalación

```bash
nvm use
npm install
cp .env.example .env
```

## Variables de entorno

Todas las variables están documentadas en `.env.example`:

- `VITE_URL_API`: URL base de la API sin `/api/v1` (por ejemplo `http://localhost:3000`).
- `VITE_CORREO_PRIVACIDAD`: correo opcional para solicitudes de eliminación de cuenta en `/eliminar-cuenta`.

## Abrir el panel

En tu computador:

```bash
npm run dev
```

Para abrir `/terminos`, `/privacidad` o «Tengo una barbería» desde la app móvil en tu red local:

```bash
npm run dev -- --host
```

Luego configura `EXPO_PUBLIC_URL_PANEL` en `frontend/.env` con la IP local de tu computador y el puerto de Vite (por ejemplo `http://192.168.0.10:5173`).

## Contrato con la API

`src/api/contrato.ts` es una copia byte a byte de `src/compartido/contrato.ts` de `barberly-api`.

## Verificación

Desde la carpeta raíz `Barberly/`:

```bash
bash .claude/scripts/verificar.sh web
```

También puedes correr en `web/`: `npm run formato && npx prettier --check .`, `npm run lint`, `npm run typecheck` y `npm run test`.
