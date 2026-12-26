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

- `VITE_URL_API`: URL base de la API sin `/api/v1` (por ejemplo `http://localhost:3000`). **Importante (D-149):** en desarrollo local, el panel y la API deben abrirse con el **mismo nombre de host** (`localhost` con `localhost`); si usas una IP en uno y `localhost` en el otro, la cookie de sesión del panel (`HttpOnly; SameSite=Strict`) no viajará. En producción, panel y API deben vivir bajo el mismo dominio principal con HTTPS (por ejemplo `panel.midominio` y `api.midominio`).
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

## Seguridad y cabeceras del hosting (CSP y HSTS, D-154)

Al compilar (`npm run build`), `vite.config.ts` inyecta `<meta http-equiv="Content-Security-Policy">` justo después de `<meta charset="UTF-8" />` usando únicamente el origen de `VITE_URL_API` (si falta, compila con advertencia y omite ese origen; si es inválida, falla). `vite preview` añade además las cabeceras que no funcionan en `<meta>`.

En producción, el hosting (Cloudflare Pages, Vercel, Nginx, etc.) **debe** enviar estas cabeceras HTTP en todas las respuestas HTML del panel:

- `Content-Security-Policy: frame-ancestors 'none'` (o la política completa en cabecera HTTP; si se activa almacenamiento externo S3/R2 para fotos, añadir su origen exacto a `img-src`).
- `Strict-Transport-Security: max-age=31536000; includeSubDomains` (solo sobre HTTPS).
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=()`

## Verificación

Desde la carpeta raíz `Barberly/`:

```bash
bash .claude/scripts/verificar.sh web
```

También puedes correr en `web/`: `npm run formato && npx prettier --check .`, `npm run lint`, `npm run typecheck` y `npm run test`.

## Capturas UX y accesibilidad (Playwright + axe-core)

El script `npm run capturas` (en `pruebas-e2e/capturas.mjs`, D-25) recorre las rutas del panel en `1440×900` y `390×844`, en modo claro y oscuro, genera capturas PNG y ejecuta `@axe-core/playwright` (WCAG 2.1 AA). Los archivos salen en `pruebas-e2e/capturas/` (ignorado por Git).

1. Instala el navegador de Chromium una sola vez:

```bash
npx playwright install chromium
```

2. Asegúrate de tener corriendo la API (`http://localhost:3000`) y el panel (`npm run dev`, `http://localhost:5173`). El script **no** levanta servidores; si alguno no responde, avisa y termina.

3. Ejecuta las capturas pasando las credenciales del propietario de la semilla por variables de entorno (nunca desde `.env`):

```bash
AUDITORIA_PROPIETARIO_CORREO=propietario@ejemplo.com \
AUDITORIA_PROPIETARIO_CLAVE=tu_clave_de_prueba \
npm run capturas
```

Variables opcionales: `AUDITORIA_URL_PANEL` (por defecto `http://localhost:5173`) y `AUDITORIA_URL_API` (por defecto `http://localhost:3000`). Las rutas dinámicas (`:id`, `:servicioId`, `:membresiaId`) se obtienen directamente desde la sesión activa sin inventar identificadores.
