import { describe, expect, it } from 'vitest';

import { colores, type TokenColor } from './colores';
import { movimiento } from './movimiento';
import { sombras } from './sombras';
import estilos from './estilos.css?raw';

// colorTextoSecundario -> --color-texto-secundario
function variableCss(token: TokenColor): string {
  return `--${token.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

const [claro = '', oscuro = ''] = estilos.split('@media (prefers-color-scheme: dark)');

describe('Tema (D-26, identidad-visual.md §2)', () => {
  it.each(Object.keys(colores.claro) as TokenColor[])(
    'estilos.css usa el mismo valor de %s que colores.ts',
    (token) => {
      expect(claro).toContain(`${variableCss(token)}: ${colores.claro[token].toLowerCase()};`);
      expect(oscuro).toContain(`${variableCss(token)}: ${colores.oscuro[token].toLowerCase()};`);
    },
  );

  it('estilos.css declara duraciones, curvaSalida, sombraHoja, prefers-reduced-motion y portada fija (§4, §6.1, D-147)', () => {
    expect(estilos).toContain(`--duracion-rapida: ${movimiento.duracionRapida}ms;`);
    expect(estilos).toContain(`--duracion-base: ${movimiento.duracionBase}ms;`);
    expect(estilos).toContain(`--duracion-lenta: ${movimiento.duracionLenta}ms;`);
    expect(estilos).toContain(`--curva-salida: ${movimiento.curvaSalida};`);
    expect(estilos).toContain(`--sombra-hoja: ${sombras.sombraHoja};`);
    expect(estilos).toContain('@media (prefers-reduced-motion: reduce)');
    expect(estilos).toContain('position: sticky;');
    expect(estilos).toContain('align-self: start;');
    expect(estilos).toContain('height: 100dvh;');
  });
});
