import { describe, expect, it } from 'vitest';

import { formatearTelefono } from '@/utilidades/telefono';

describe('formatearTelefono (E4B.P, T8.64)', () => {
  it('formatea celulares ecuatorianos con +593 o 0 inicial', () => {
    expect(formatearTelefono('+593981000101')).toBe('098 100 0101');
    expect(formatearTelefono('0991234567')).toBe('099 123 4567');
  });

  it('formatea fijos ecuatorianos con +593 o 0 inicial', () => {
    expect(formatearTelefono('+59342510101')).toBe('04 251 0101');
    expect(formatearTelefono('022345678')).toBe('02 234 5678');
  });

  it('devuelve números fuera de Ecuador tal cual y vacíos como cadena vacía', () => {
    expect(formatearTelefono('+13055551234')).toBe('+13055551234');
    expect(formatearTelefono('+34 612 345 678')).toBe('+34 612 345 678');
    expect(formatearTelefono(null)).toBe('');
    expect(formatearTelefono('   ')).toBe('');
  });
});
