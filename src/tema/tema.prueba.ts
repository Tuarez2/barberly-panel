import { describe, expect, it } from 'vitest';

import { colores, type TokenColor } from './colores';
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
});
