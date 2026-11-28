// AUT-09: id de la membresia activa del propietario, en localStorage. No es un secreto: solo se
// compara con las membresias que devuelve GET /usuarios/yo; la API verifica cada :id.
export const CLAVE_BARBERIA_ACTIVA = 'barberly.membresiaActiva';

export const almacenBarberiaActiva = {
  leer(): string | null {
    try {
      return localStorage.getItem(CLAVE_BARBERIA_ACTIVA);
    } catch {
      return null;
    }
  },
  guardar(id: string): void {
    try {
      localStorage.setItem(CLAVE_BARBERIA_ACTIVA, id);
    } catch {
      // Sin localStorage la eleccion dura lo que la pestana.
    }
  },
  limpiar(): void {
    try {
      localStorage.removeItem(CLAVE_BARBERIA_ACTIVA);
    } catch {
      // Nada que borrar.
    }
  },
};
