// api/docs/identidad-visual.md §6.1 (D-26, E4B.N): mismas duraciones que la app (150/250/400 ms)
// y curva ease-out cúbico. Con reducir movimiento todo pasa a desvanecido simple de duracionRapida.
export const movimiento = {
  duracionRapida: 150,
  duracionBase: 250,
  duracionLenta: 400,
  curvaSalida: 'cubic-bezier(0.215, 0.61, 0.355, 1)',
} as const;
