// api/docs/identidad-visual.md §4: sin sombras difusas en tarjetas (borde 1 px + fondo/superficie).
// Solo existen sombraHoja y sombraNav.
export const sombras = {
  sombraHoja: '0 -4px 16px rgb(0 0 0 / 0.12)',
  sombraNav: '0 12px 14px rgb(27 26 23 / 0.28)',
} as const;
