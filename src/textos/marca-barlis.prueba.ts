// D-79 (E4B.O, T8.37): el nombre comercial es Barlis en el título y los textos del panel.
import { describe, expect, it } from 'vitest';

import html from '../../index.html?raw';

import { textos } from './index';

describe('D-79: nombre comercial Barlis en el panel', () => {
  it('el título de la pestaña y la marca dicen Barlis', () => {
    expect(html).toContain('<title>Barlis · Panel</title>');
    expect(textos.marca.nombre).toBe('Barlis');
  });

  it('ningún texto del panel dice Barberly', () => {
    expect(JSON.stringify(textos)).not.toMatch(/barberly/i);
  });
});
