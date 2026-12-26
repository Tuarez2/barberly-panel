// AUT-09: id de la membresia activa del propietario, en localStorage. No es un secreto: solo se
// compara con las membresias que devuelve GET /usuarios/yo; la API verifica cada :id.
export const CLAVE_BARBERIA_ACTIVA = 'barberly.membresiaActiva';

// Preferencia por barberia del Resumen (visible/oculta): se borra junto con la sesion.
export const PREFIJO_VISIBLE_OCULTA = 'barberly.visibleOculta.';

const PREFIJO_PUBLICACION = 'barberly.publicacion.';
type MarcaPublicacion = 'sin-publicar' | 'vista';
const marcasPublicacion = new Map<string, MarcaPublicacion>();

export const almacenPublicacion = {
  leer(barberiaId: string): MarcaPublicacion | undefined {
    try {
      const marca = localStorage.getItem(PREFIJO_PUBLICACION + barberiaId);
      return marca === 'sin-publicar' || marca === 'vista' ? marca : undefined;
    } catch {
      return marcasPublicacion.get(barberiaId);
    }
  },
  guardar(barberiaId: string, marca: MarcaPublicacion): void {
    marcasPublicacion.set(barberiaId, marca);
    try {
      localStorage.setItem(PREFIJO_PUBLICACION + barberiaId, marca);
    } catch {
      // La marca se conserva durante esta sesion.
    }
  },
  async marcarAvisada(barberiaId: string, vigente: () => boolean): Promise<boolean> {
    const marcar = () => {
      if (!vigente() || almacenPublicacion.leer(barberiaId) !== 'sin-publicar') return false;
      almacenPublicacion.guardar(barberiaId, 'vista');
      return true;
    };
    try {
      if (navigator.locks)
        return await navigator.locks.request(PREFIJO_PUBLICACION + barberiaId, marcar);
    } catch {
      // Si el navegador bloquea Web Locks, se conserva la marca por barbería.
    }
    return marcar();
  },
};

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
  // D-153 (ajuste 6): limpia solo las claves de esta barberia sin borrar las demas.
  limpiarBarberia(barberiaId: string, membresiaId?: string | null): void {
    marcasPublicacion.delete(barberiaId);
    try {
      if (!membresiaId || localStorage.getItem(CLAVE_BARBERIA_ACTIVA) === membresiaId) {
        localStorage.removeItem(CLAVE_BARBERIA_ACTIVA);
      }
      localStorage.removeItem(PREFIJO_VISIBLE_OCULTA + barberiaId);
      localStorage.removeItem(PREFIJO_PUBLICACION + barberiaId);
    } catch {
      // Nada que borrar.
    }
  },
  limpiar(): void {
    marcasPublicacion.clear();
    try {
      localStorage.removeItem(CLAVE_BARBERIA_ACTIVA);
      for (const clave of Object.keys(localStorage)) {
        if (clave.startsWith(PREFIJO_VISIBLE_OCULTA) || clave.startsWith(PREFIJO_PUBLICACION)) {
          localStorage.removeItem(clave);
        }
      }
    } catch {
      // Nada que borrar.
    }
  },
};
