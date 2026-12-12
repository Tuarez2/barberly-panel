// Apoyo de las pruebas de Feriados y cierres: API falsa común (no es una prueba).
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';

export const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
export const ID = corteFino.barberia.id;
export const LUIS = '6f1c2a40-0000-4000-8000-000000000701';
export const BLOQUEO_DIA = '6f1c2a40-0000-4000-8000-000000000a01';
export const BLOQUEO_HORAS = '6f1c2a40-0000-4000-8000-000000000a02';
export const GET_BLOQUEOS = `GET /barberias/${ID}/bloqueos`;
// D-80: la consulta de pendientes (menú, Resumen y Por aprobar) va aparte de la lista.
export const GET_PENDIENTES = `${GET_BLOQUEOS}?estado=PENDIENTE`;

// Dos cierres en America/Guayaquil (UTC-5): Navidad todo el día y una pausa de Luis de 13:00 a 14:00.
export const NAVIDAD = {
  id: BLOQUEO_DIA,
  barberoId: null,
  iniciaEn: '2026-12-25T05:00:00.000Z',
  terminaEn: '2026-12-26T05:00:00.000Z',
  motivo: 'Navidad',
};
export const PAUSA_LUIS = {
  id: BLOQUEO_HORAS,
  barberoId: LUIS,
  iniciaEn: '2026-12-12T18:00:00.000Z',
  terminaEn: '2026-12-12T19:00:00.000Z',
  motivo: null,
};

export const pagina = (datos: unknown[], total = datos.length) =>
  json({ datos, meta: { pagina: 1, limite: 10, total } });

const personal = [
  {
    membresiaId: '6f1c2a40-0000-4000-8000-000000000711',
    rol: 'BARBERO',
    estado: 'ACTIVO',
    usuario: { nombre: 'Luis', correo: 'luis@correo.com' },
    barbero: {
      id: LUIS,
      nombreVisible: 'Luis',
      urlFoto: null,
      puedeEditarHorario: false,
      servicios: [],
    },
    citasFuturas: 0,
  },
];

export function preparar() {
  const api = conSesionGuardada(perfilCon([corteFino]));
  api.responder(`GET /barberias/${ID}`, () =>
    json({ datos: { id: ID, zonaHoraria: 'America/Guayaquil', publicada: true } }),
  );
  api.responder(`GET /barberias/${ID}/personal`, () =>
    json({ datos: personal, meta: { pagina: 1, limite: 50, total: 1 } }),
  );
  api.responder(GET_BLOQUEOS, () => pagina([NAVIDAD, PAUSA_LUIS]));
  api.responder(GET_PENDIENTES, () => pagina([]));
  api.responder(`GET /barberias/${ID}/agenda`, () =>
    json({ datos: { desde: '2026-12-01', hasta: '2026-12-31', dias: [] } }),
  );
  return api;
}
