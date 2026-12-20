// D-82, D-109: las páginas públicas de enlace/QR (/b/...) no llaman a la API, tampoco para
// recuperar una sesión guardada; el token de renovación se queda como está.
// React Router no distingue mayúsculas en las rutas: `/B/…` también muestra la página pública.
export function esRutaPublicaSinApi(ruta: string): boolean {
  const minusculas = ruta.toLowerCase();
  return minusculas === '/b' || minusculas.startsWith('/b/');
}
