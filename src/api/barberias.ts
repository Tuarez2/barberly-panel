// Barberias (DERCAS §10.2 Administracion, AUT-10, D-13, D-07).
import { pedir } from './cliente';
import type { BarberiaRegistrada, EntradaRegistroBarberia } from './contrato';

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
