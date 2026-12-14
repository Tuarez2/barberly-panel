// Barberias (DERCAS §10.2 Administracion, AUT-10, ADM-01, D-13, D-07).
import { pedir } from './cliente';
import type {
  BarberiaEditada,
  BarberiaRegistrada,
  DetalleBarberia,
  EntradaEdicionBarberia,
  EntradaEdicionReglas,
  EntradaRegistroBarberia,
  EntradaSugerirDescripcionBarberia,
  EntradaVisibilidadBarberia,
  PortadaBarberia,
  ReglasBarberia,
  SugerenciaDescripcion,
  VisibilidadBarberia,
} from './contrato';

// AUT-10: crea la barberia sin publicar y la membresia PROPIETARIO ACTIVO del usuario autenticado.
export async function registrarBarberia(
  entrada: EntradaRegistroBarberia,
): Promise<BarberiaRegistrada> {
  const { datos } = await pedir<BarberiaRegistrada>('/barberias', {
    metodo: 'POST',
    cuerpo: entrada,
    autenticado: true,
  });
  return datos;
}

// Clave de TanStack Query del detalle de una barberia.
export const claveBarberia = (barberiaId: string) => ['barberias', barberiaId] as const;

// GET /barberias/:id autenticado: a los miembros ACTIVO trae ademas `publicada` y `activo` (D-07).
export async function obtenerBarberia(
  barberiaId: string,
  senal?: AbortSignal,
): Promise<DetalleBarberia> {
  const { datos } = await pedir<DetalleBarberia>(`/barberias/${barberiaId}`, {
    autenticado: true,
    senal,
  });
  return datos;
}

// ADM-01: PATCH /barberias/:id con al menos un dato; la descripcion vacia ('') la borra.
export type CambiosBarberia = Omit<EntradaEdicionBarberia, 'descripcion'> & {
  descripcion?: string;
};

export async function editarBarberia(
  barberiaId: string,
  cambios: CambiosBarberia,
): Promise<BarberiaEditada> {
  const { datos } = await pedir<BarberiaEditada>(`/barberias/${barberiaId}`, {
    metodo: 'PATCH',
    cuerpo: cambios,
    autenticado: true,
  });
  return datos;
}

// O4 (D-83): PATCH /barberias/:id/visibilidad (solo P). Pausa o reactiva reservas nuevas.
export async function actualizarVisibilidadBarberia(
  barberiaId: string,
  entrada: EntradaVisibilidadBarberia,
): Promise<VisibilidadBarberia> {
  const { datos } = await pedir<VisibilidadBarberia>(`/barberias/${barberiaId}/visibilidad`, {
    metodo: 'PATCH',
    cuerpo: entrada,
    autenticado: true,
  });
  return datos;
}

// ADM-01: la API acepta JPEG o PNG (por contenido) de hasta 5 MB en el campo `imagen`.
export const TIPOS_PORTADA = ['image/jpeg', 'image/png'];
export const BYTES_MAXIMOS_PORTADA = 5 * 1024 * 1024;

export function portadaValida(archivo: File): boolean {
  return TIPOS_PORTADA.includes(archivo.type) && archivo.size <= BYTES_MAXIMOS_PORTADA;
}

// PUT /barberias/:id/portada (multipart): reemplaza la portada y devuelve su URL publica.
export async function subirPortada(barberiaId: string, imagen: File): Promise<PortadaBarberia> {
  const formulario = new FormData();
  formulario.append('imagen', imagen);
  const { datos } = await pedir<PortadaBarberia>(`/barberias/${barberiaId}/portada`, {
    metodo: 'PUT',
    cuerpo: formulario,
    autenticado: true,
  });
  return datos;
}

// DELETE /barberias/:id/portada: 204, tambien si no habia portada.
export async function quitarPortada(barberiaId: string): Promise<void> {
  await pedir<void>(`/barberias/${barberiaId}/portada`, { metodo: 'DELETE', autenticado: true });
}

// ADM-10, ADM-15, D-61 a D-65: GET /barberias/:id trae el conjunto completo para miembros ACTIVO.
export function sonReglasCompletas(reglas: DetalleBarberia['reglas']): reglas is ReglasBarberia {
  return 'anticipoDisponible' in reglas;
}

// PATCH /barberias/:id/reglas: actualiza reglas de reserva y configuracion del anticipo (rol P).
export async function editarReglas(
  barberiaId: string,
  cambios: EntradaEdicionReglas,
): Promise<ReglasBarberia> {
  const { datos } = await pedir<ReglasBarberia>(`/barberias/${barberiaId}/reglas`, {
    metodo: 'PATCH',
    cuerpo: cambios,
    autenticado: true,
  });
  return datos;
}

// D-77, I1, S2: POST /barberias/:id/sugerir-descripcion (solo P; nunca guarda).
export async function sugerirDescripcionBarberia(
  barberiaId: string,
  entrada: EntradaSugerirDescripcionBarberia,
  senal?: AbortSignal,
): Promise<SugerenciaDescripcion> {
  const { datos } = await pedir<SugerenciaDescripcion>(
    `/barberias/${barberiaId}/sugerir-descripcion`,
    {
      metodo: 'POST',
      cuerpo: entrada,
      autenticado: true,
      senal,
    },
  );
  return datos;
}
