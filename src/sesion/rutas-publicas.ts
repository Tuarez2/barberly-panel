// D-82, D-109: las páginas públicas de enlace/QR (/b/...) no llaman a la API, tampoco para
// recuperar una sesión guardada; el token de renovación se queda como está.
export function esRutaPublicaSinApi(ruta: string): boolean {
  return ruta === '/b' || ruta.startsWith('/b/');
}
