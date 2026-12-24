# AGENTS.md — Barberly (panel web)

Panel web del propietario de Barberly (D-10): toda la parte administrativa de su barbería. React + Vite; solo habla con la API (`barberly-api`).
Cliente y barbero usan la app móvil (`barberly-movil`). Un usuario sin membresía PROPIETARIO activa ve Sin acceso y no llega a ninguna pantalla de administración (HU-AUT-02).
Fuente de verdad: `../api/docs/DERCAS.md` + `../api/docs/decisiones.md` (D-11); si se contradicen, gana la decisión más reciente. Si difieren de este archivo, ganan ellos: avisa, no improvises.

## Repositorios (D-11)

Los tres se clonan en la carpeta de trabajo `Barberly/` como `api/` (`barberly-api`, con `docs/`), `frontend/` (`barberly-movil`) y `web/` (`barberly-panel`, este). El espacio de trabajo multi-repositorio vive en `Barberly/CLAUDE.md` (D-27, D-78). La documentación se lee en `../api/docs/` y no se copia aquí.
`src/api/contrato.ts` es una copia del contrato de la API (`src/compartido/contrato.ts` en `barberly-api`); la referencia es `GET /api/v1/documentacion`.

## Stack (fijo: no cambies de librería sin preguntar)

- React, Vite, TypeScript estricto, React Router, TanStack Query, React Hook Form + Zod, Luxon (D-10).
- Tailwind CSS y shadcn/ui con la paleta y las fuentes de `../api/docs/identidad-visual.md` (D-26). Tokens en `src/tema/`, componentes base en `src/componentes/`; úsalos antes de crear otros.
- Pruebas con Vitest y Testing Library; las de navegador de punta a punta en `pruebas-e2e/`.
- ESLint y Prettier. Toda dependencia nueva se justifica en el PR.

## Nombres

- Lo propio va en español sin tildes ni ñ: rutas, carpetas, archivos, componentes, funciones, variables, tipos y pruebas.
- En inglés solo lo que impone la tecnología: palabras reservadas, librerías y sus APIs, `id`, términos técnicos (`token`, `hash`) y archivos estándar (`vite.config.ts`, `components.json`).
- Componentes y tipos `PascalCase`; variables `camelCase`; códigos de error `MAYUSCULAS`; rutas y archivos en minúsculas con guiones. Pruebas: `*.prueba.ts(x)`.

## Flujo SDD

1. Lee `../api/docs/especificaciones/<modulo>.md` y lo que referencia.
2. Si cambia el comportamiento, la especificación se actualiza antes en `barberly-api`.
3. Presenta un plan de 5 a 8 líneas por funcionalidad y espera OK (D-27); las dudas menores se anotan en el PR.
4. Tareas pequeñas, una rama por tarea, un PR por funcionalidad; no refactorices fuera del alcance.
5. Pruebas desde los criterios de aceptación.
6. Cita los códigos RN/AUT en commits y pruebas.

### Verificación y entrega

- Durante el trabajo, corre `npm run lint`, `npm run typecheck` y solo las pruebas relacionadas con los archivos tocados. Usa `npx vitest related --run src/ruta/archivo.tsx` o el archivo de prueba concreto con `npm test -- src/ruta/archivo.prueba.tsx`.
- Nunca dos suites a la vez (tampoco en dos repositorios o dos sesiones), ni lint o typecheck en paralelo con las pruebas: la memoria no alcanza.
- Para cambios solo en `docs/**` o `*.md`, basta `npx prettier --check --ignore-unknown -- <archivos cambiados>`. Revisa solo los archivos existentes, respeta las exclusiones del proyecto y omite la suite de pruebas.
- Para los demás cambios, ejecuta `bash .claude/skills/verificar/scripts/verificar.sh` una sola vez al final, antes del push. Repite la suite completa solo si algo falla.
- Publica, abre o actualiza el PR, informa y termina. El usuario revisa el CI exigido por la protección de `main` antes de fusionarlo.

## Tareas y Git

- Las tareas están en `../api/docs/hoja-de-ruta.md`; si no está, primero se agrega allí.
- Git es automático (D-29): Claude crea la rama de la funcionalidad y la de cada tarea, hace el commit de cada tarea tras las comprobaciones del flujo y con `revisor-seguridad` sin Bloqueantes, la une a su funcionalidad con `--no-ff`, publica la rama y abre el PR con `gh pr create`.
- El usuario aprueba el plan, prueba en el navegador, revisa el PR y lo fusiona en GitHub con el CI en verde. Claude nunca fusiona un PR.
- Nunca commit ni merge en `main`, nunca push a `main` ni con `--force`: lo bloquea el hook `proteger`.
- Programa la sesión principal con las skills, incluidas las pruebas; los subagentes (`revisor-seguridad`, `Explore`) no crean ramas ni hacen commit o push (D-78).

## Comandos

- `npm install` en la raíz.
- `npm run dev` (Vite; `--host` para abrirlo desde el teléfono en la misma red) · `npm run build`.
- `npm run lint` · `npm run typecheck` · `npm run test` · `npm run formato`.
- La URL de la API va en `VITE_URL_API` (`.env.example`); el origen del panel debe estar en `ORIGENES_CORS` de la API (D-10).

## Referencias

- `../api/docs/pantallas.md` (pantalla → nodo, ruta del panel y endpoints) · `../api/docs/identidad-visual.md` (tokens; enlace a Figma).
- `../api/docs/errores.md` · `../api/docs/decisiones.md` · `../api/docs/especificaciones/`.
- `../api/docs/flujo-de-trabajo.md` · `../api/docs/hoja-de-ruta.md` (solo la fila de la tarea, nunca completa).
- `../api/docs/DERCAS.md`: solo la sección puntual, nunca completo.

## Reglas no negociables

- El panel solo habla con la API; las reglas de negocio las aplica siempre el backend.
- Sesión (D-12): token de acceso solo en memoria; token de renovación en localStorage; cerrar sesión lo borra. Una sola renovación a la vez; solo AUTENTICACION_REQUERIDA borra la sesión local.
- Sin `dangerouslySetInnerHTML` ni HTML sin escapar (D-12).
- Barbería activa (AUT-09): el id de membresía se guarda en localStorage; las rutas con `:id` usan el `barberiaId` de la elegida.
- Solo pantallas del propietario; las de cliente y barbero van en la app (D-10).

## Hecho significa

Cumple su HU · pruebas pasan · `lint` y `typecheck` limpios · probado en el navegador de escritorio y del teléfono.

## No hacer

- Nombrar en inglés algo propio.
- Confiar en la validación del panel en lugar de la del backend.
- Exponer correos de otros usuarios o datos entre barberías.
- Guardar el token de acceso en localStorage, sessionStorage o cookies.
- Inventar endpoints, campos o errores: usa DERCAS §9, §10 y Anexo B, o pregunta.
