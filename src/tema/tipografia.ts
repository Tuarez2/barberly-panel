// api/docs/identidad-visual.md §3. Cada estilo es una utilidad de Tailwind definida en estilos.css.
// Fraunces solo para titulos cortos y momentos de marca; nunca en parrafos, botones ni cifras.
export const fuentes = {
  titulo: 'Fraunces',
  cuerpo: 'DM Sans',
} as const;

export const tipografia = {
  tituloGrande: 'titulo-grande',
  titulo: 'titulo',
  subtitulo: 'subtitulo',
  cuerpo: 'cuerpo',
  cuerpoFuerte: 'cuerpo-fuerte',
  textoChico: 'texto-chico',
  etiqueta: 'etiqueta',
  cifra: 'cifra',
} as const;

export type EstiloTexto = keyof typeof tipografia;
