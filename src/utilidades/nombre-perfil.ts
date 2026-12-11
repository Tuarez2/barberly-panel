// T8.31 (AUT-05, D-40): la API pone "Cliente" cuando el proveedor no trae un nombre válido. En
// Completa tu perfil ese nombre (o "Usuario") no se ofrece como propio: el campo empieza vacío.
const NOMBRES_POR_DEFECTO = new Set(['cliente', 'usuario']);

export function esNombrePorDefecto(nombre: string | null | undefined): boolean {
  return NOMBRES_POR_DEFECTO.has((nombre ?? '').trim().toLowerCase());
}

export function nombreInicialPerfil(nombre: string | null | undefined): string {
  return nombre && !esNombrePorDefecto(nombre) ? nombre : '';
}
