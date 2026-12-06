// Fechas en la zona de la barberia, cerca de la medianoche (RN-38, D-41). El navegador se simula
// en Asia/Tokyo para comprobar que nunca se usa su zona.
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { aFechaHoraLocal, aIniciaEnUtc, hoyEnBarberia, rangoSemana } from './zona-horaria';

const GUAYAQUIL = 'America/Guayaquil'; // UTC-5, sin horario de verano

describe('zona horaria de la barberia', () => {
  const zonaOriginal = Settings.defaultZone;
  const ahoraOriginal = Settings.now;

  beforeEach(() => {
    Settings.defaultZone = 'Asia/Tokyo';
  });

  afterEach(() => {
    Settings.defaultZone = zonaOriginal;
    Settings.now = ahoraOriginal;
  });

  it('hoy a las 23:50 locales sigue siendo el mismo dia aunque en Tokio ya sea el siguiente', () => {
    Settings.now = () => Date.parse('2026-12-06T04:50:00Z'); // 23:50 del 5 en Guayaquil
    expect(hoyEnBarberia(GUAYAQUIL)).toBe('2026-12-05');
  });

  it('hoy a las 00:10 locales ya es el dia siguiente', () => {
    Settings.now = () => Date.parse('2026-12-06T05:10:00Z'); // 00:10 del 6 en Guayaquil
    expect(hoyEnBarberia(GUAYAQUIL)).toBe('2026-12-06');
  });

  it('convierte un instante UTC a fecha y hora locales a ambos lados de la medianoche', () => {
    expect(aFechaHoraLocal('2026-12-06T04:50:00.000Z', GUAYAQUIL)).toEqual({
      fecha: '2026-12-05',
      hora: '23:50',
    });
    expect(aFechaHoraLocal('2026-12-06T05:10:00.000Z', GUAYAQUIL)).toEqual({
      fecha: '2026-12-06',
      hora: '00:10',
    });
  });

  it('arma iniciaEn en UTC desde fecha y hora locales, incluso cerca de la medianoche', () => {
    expect(aIniciaEnUtc('2026-12-05', '23:50', GUAYAQUIL)).toBe('2026-12-06T04:50:00Z');
    expect(aIniciaEnUtc('2026-12-06', '00:10', GUAYAQUIL)).toBe('2026-12-06T05:10:00Z');
  });

  it('ida y vuelta: iniciaEn vuelve a la misma fecha y hora locales', () => {
    const iniciaEn = aIniciaEnUtc('2026-12-06', '00:10', GUAYAQUIL);
    expect(aFechaHoraLocal(iniciaEn, GUAYAQUIL)).toEqual({ fecha: '2026-12-06', hora: '00:10' });
  });

  it('da la semana de lunes a domingo de la fecha local', () => {
    expect(rangoSemana('2026-12-05', GUAYAQUIL)).toEqual({
      desde: '2026-11-30',
      hasta: '2026-12-06',
    });
    expect(rangoSemana('2026-12-06', GUAYAQUIL)).toEqual({
      desde: '2026-11-30',
      hasta: '2026-12-06',
    });
    expect(rangoSemana('2026-12-07', GUAYAQUIL)).toEqual({
      desde: '2026-12-07',
      hasta: '2026-12-13',
    });
  });

  it('rechaza una zona no valida en lugar de caer en la del navegador', () => {
    expect(() => hoyEnBarberia('No/Existe')).toThrow();
  });
});
