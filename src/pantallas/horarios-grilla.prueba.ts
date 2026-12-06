import { describe, expect, it } from 'vitest';

import {
  abrirOCerrarDia,
  aplicarLunesAViernes,
  cambiarHora,
  cambiarPausa,
  copiarDia,
  filasDesdeSemana,
  hayCambios,
  hayErrores,
  mensajesGrilla,
  ponerPausa,
  quitarPausa,
  salidasDeBarberia,
  semanaDesdeFilas,
  validarDia,
  type DiaGrilla,
  type SemanaGrilla,
} from './horarios-grilla';

const fila = (
  diaSemana: number,
  horaApertura = '09:00',
  horaCierre = '18:00',
  inicioPausa: string | null = null,
  finPausa: string | null = null,
) => ({ diaSemana, horaApertura, horaCierre, inicioPausa, finPausa });

const dia = (cambios: Partial<DiaGrilla> = {}): DiaGrilla => ({
  diaSemana: 1,
  abierto: true,
  apertura: '09:00',
  cierre: '18:00',
  pausa: null,
  ...cambios,
});

const buscar = (semana: SemanaGrilla, n: number) => semana.find((d) => d.diaSemana === n)!;

describe('Conversion de la semana (ADM-05, D-31)', () => {
  it('ordena de lunes a domingo y deja cerrado el dia sin fila', () => {
    const semana = semanaDesdeFilas([fila(0), fila(3, '10:00', '20:00', '13:00', '14:00')]);
    expect(semana.map((d) => d.diaSemana)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(buscar(semana, 1).abierto).toBe(false);
    expect(buscar(semana, 0).abierto).toBe(true);
    expect(buscar(semana, 3)).toMatchObject({
      abierto: true,
      apertura: '10:00',
      cierre: '20:00',
      pausa: { inicio: '13:00', fin: '14:00' },
    });
  });

  it('ida y vuelta: omite los dias cerrados y conserva la pausa', () => {
    const filas = [fila(1), fila(3, '10:00', '20:00', '13:00', '14:00')];
    expect(filasDesdeSemana(semanaDesdeFilas(filas))).toEqual(filas);
  });

  it('sin filas, el PUT va vacio', () => {
    expect(filasDesdeSemana(semanaDesdeFilas([]))).toEqual([]);
  });

  it('acepta pausa ausente (undefined) en las filas', () => {
    const semana = semanaDesdeFilas([{ diaSemana: 2, horaApertura: '08:00', horaCierre: '12:00' }]);
    expect(buscar(semana, 2).pausa).toBeNull();
  });
});

describe('Acciones sobre la semana', () => {
  const base = semanaDesdeFilas([fila(1, '08:00', '17:00', '12:00', '13:00'), fila(2)]);

  it('copia un dia a varios sin tocar los demas ni compartir la pausa', () => {
    const semana = copiarDia(base, 1, [3, 6]);
    expect(buscar(semana, 3)).toEqual({ ...buscar(base, 1), diaSemana: 3 });
    expect(buscar(semana, 6).pausa).toEqual({ inicio: '12:00', fin: '13:00' });
    expect(buscar(semana, 6).pausa).not.toBe(buscar(semana, 1).pausa);
    expect(buscar(semana, 2)).toEqual(buscar(base, 2));
    expect(buscar(semana, 1)).toEqual(buscar(base, 1));
  });

  it('copiar un dia cerrado cierra los destinos', () => {
    const semana = copiarDia(base, 4, [1]);
    expect(buscar(semana, 1).abierto).toBe(false);
  });

  it('aplica de lunes a viernes sin tocar sabado ni domingo', () => {
    const semana = aplicarLunesAViernes(base, 1);
    for (const n of [1, 2, 3, 4, 5]) {
      expect(buscar(semana, n)).toMatchObject({
        abierto: true,
        apertura: '08:00',
        cierre: '17:00',
      });
    }
    expect(buscar(semana, 6).abierto).toBe(false);
    expect(buscar(semana, 0).abierto).toBe(false);
  });

  it('cerrar y reabrir recupera las ultimas horas', () => {
    const editada = cambiarHora(base, 1, 'cierre', '19:30');
    const cerrada = abrirOCerrarDia(editada, 1, false);
    expect(buscar(cerrada, 1).abierto).toBe(false);
    expect(filasDesdeSemana(cerrada).some((f) => f.diaSemana === 1)).toBe(false);
    const reabierta = abrirOCerrarDia(cerrada, 1, true);
    expect(buscar(reabierta, 1)).toMatchObject({
      abierto: true,
      apertura: '08:00',
      cierre: '19:30',
    });
    expect(buscar(reabierta, 1).pausa).toEqual({ inicio: '12:00', fin: '13:00' });
  });

  it('abrir un dia que estaba cerrado usa 09:00 a 18:00', () => {
    expect(buscar(abrirOCerrarDia(base, 5, true), 5)).toMatchObject({
      abierto: true,
      apertura: '09:00',
      cierre: '18:00',
      pausa: null,
    });
  });

  it('quita y pone la pausa', () => {
    const sin = quitarPausa(base, 1);
    expect(buscar(sin, 1).pausa).toBeNull();
    expect(buscar(ponerPausa(sin, 1), 1).pausa).toEqual({ inicio: '13:00', fin: '14:00' });
    expect(buscar(ponerPausa(sin, 1, { inicio: '11:00', fin: '11:15' }), 1).pausa).toEqual({
      inicio: '11:00',
      fin: '11:15',
    });
  });

  it('cambia una hora de la pausa y no muta el original', () => {
    const semana = cambiarPausa(base, 1, 'fin', '13:30');
    expect(buscar(semana, 1).pausa).toEqual({ inicio: '12:00', fin: '13:30' });
    expect(buscar(base, 1).pausa).toEqual({ inicio: '12:00', fin: '13:00' });
  });
});

describe('Validacion por dia (RN-10, D-31)', () => {
  it('un dia valido o cerrado no tiene errores', () => {
    expect(validarDia(dia({ pausa: { inicio: '13:00', fin: '14:00' } }))).toEqual({});
    expect(validarDia(dia({ abierto: false, apertura: 'xx', cierre: '01:00' }))).toEqual({});
  });

  it('cierre igual o antes de la apertura', () => {
    expect(validarDia(dia({ cierre: '09:00' })).cierre).toBe(mensajesGrilla.cierreAntes);
    expect(validarDia(dia({ cierre: '08:45' })).cierre).toBe(mensajesGrilla.cierreAntes);
  });

  it('casos borde 00:00 y 23:45', () => {
    expect(validarDia(dia({ apertura: '00:00', cierre: '23:45' }))).toEqual({});
    expect(validarDia(dia({ apertura: '23:45', cierre: '00:00' })).cierre).toBe(
      mensajesGrilla.cierreAntes,
    );
    expect(validarDia(dia({ apertura: '00:00', cierre: '00:00' })).cierre).toBe(
      mensajesGrilla.cierreAntes,
    );
  });

  it('horas fuera de los bloques de 15 minutos', () => {
    const errores = validarDia(dia({ apertura: '09:10', cierre: '18:05' }));
    expect(errores.apertura).toBe(mensajesGrilla.formatoHora);
    expect(errores.cierre).toBe(mensajesGrilla.formatoHora);
    expect(validarDia(dia({ apertura: '' })).apertura).toBe(mensajesGrilla.formatoHora);
    expect(validarDia(dia({ cierre: '24:00' })).cierre).toBe(mensajesGrilla.formatoHora);
    const pausa = validarDia(dia({ pausa: { inicio: '13:07', fin: '14:00' } }));
    expect(pausa.inicioPausa).toBe(mensajesGrilla.formatoHora);
    expect(pausa.finPausa).toBeUndefined();
  });

  it('pausa incompleta', () => {
    expect(validarDia(dia({ pausa: { inicio: '', fin: '14:00' } })).inicioPausa).toBe(
      mensajesGrilla.pausaIncompleta,
    );
    expect(validarDia(dia({ pausa: { inicio: '13:00', fin: '' } })).finPausa).toBe(
      mensajesGrilla.pausaIncompleta,
    );
  });

  it('fin de la pausa antes o igual al inicio', () => {
    expect(validarDia(dia({ pausa: { inicio: '14:00', fin: '14:00' } })).finPausa).toBe(
      mensajesGrilla.pausaFinAntes,
    );
    expect(validarDia(dia({ pausa: { inicio: '14:00', fin: '13:00' } })).finPausa).toBe(
      mensajesGrilla.pausaFinAntes,
    );
  });

  it('pausa fuera del horario', () => {
    expect(validarDia(dia({ pausa: { inicio: '08:45', fin: '10:00' } }))).toEqual({
      inicioPausa: mensajesGrilla.pausaFuera,
    });
    expect(validarDia(dia({ pausa: { inicio: '17:00', fin: '18:15' } }))).toEqual({
      finPausa: mensajesGrilla.pausaFuera,
    });
  });

  it('una pausa que toca la apertura o el cierre es valida', () => {
    expect(validarDia(dia({ pausa: { inicio: '17:00', fin: '18:00' } }))).toEqual({});
    expect(validarDia(dia({ pausa: { inicio: '09:00', fin: '09:15' } }))).toEqual({});
    expect(
      validarDia(
        dia({ apertura: '00:00', cierre: '23:45', pausa: { inicio: '23:30', fin: '23:45' } }),
      ),
    ).toEqual({});
  });

  it('hayErrores revisa toda la semana y omite dias cerrados', () => {
    const semana = semanaDesdeFilas([fila(1), fila(2)]);
    expect(hayErrores(semana)).toBe(false);
    expect(hayErrores(cambiarHora(semana, 2, 'cierre', '08:00'))).toBe(true);
    expect(hayErrores(abrirOCerrarDia(cambiarHora(semana, 2, 'cierre', '08:00'), 2, false))).toBe(
      false,
    );
  });
});

describe('Comparacion con la barberia (RN-05, D-44)', () => {
  const barberia = semanaDesdeFilas([fila(1, '09:00', '18:00'), fila(2, '10:00', '16:00')]);

  it('dentro del horario no hay salidas', () => {
    const barbero = semanaDesdeFilas([fila(1, '09:00', '18:00'), fila(2, '11:00', '15:45')]);
    expect(salidasDeBarberia(barbero, barberia)).toEqual([]);
  });

  it('detecta apertura anterior, cierre posterior y ambos', () => {
    const barbero = semanaDesdeFilas([fila(1, '08:45', '18:00'), fila(2, '09:00', '16:15')]);
    const salidas = salidasDeBarberia(barbero, barberia);
    expect(salidas.map((s) => [s.diaSemana, s.motivos])).toEqual([
      [1, ['ABRE_ANTES']],
      [2, ['ABRE_ANTES', 'CIERRA_DESPUES']],
    ]);
    expect(salidas[0]?.mensaje).toBe('Abre antes que la barbería');
  });

  it('abierto un dia que la barberia cierra', () => {
    const barbero = semanaDesdeFilas([fila(0, '10:00', '12:00')]);
    expect(salidasDeBarberia(barbero, barberia)).toEqual([
      expect.objectContaining({ diaSemana: 0, motivos: ['DIA_CERRADO'] }),
    ]);
  });

  it('un dia cerrado del barbero nunca se sale', () => {
    expect(salidasDeBarberia(semanaDesdeFilas([]), barberia)).toEqual([]);
  });

  it('bordes: 00:00 a 23:45 contra una barberia de 00:00 a 23:45', () => {
    const general = semanaDesdeFilas([fila(1, '00:00', '23:45')]);
    expect(salidasDeBarberia(semanaDesdeFilas([fila(1, '00:00', '23:45')]), general)).toEqual([]);
  });
});

describe('Hay cambios', () => {
  const inicial = semanaDesdeFilas([fila(1), fila(2, '10:00', '16:00', '12:00', '13:00')]);

  it('igual no hay cambios', () => {
    expect(hayCambios(inicial, semanaDesdeFilas(filasDesdeSemana(inicial)))).toBe(false);
  });

  it('detecta hora, pausa y apertura o cierre de dia', () => {
    expect(hayCambios(inicial, cambiarHora(inicial, 1, 'apertura', '09:15'))).toBe(true);
    expect(hayCambios(inicial, quitarPausa(inicial, 2))).toBe(true);
    expect(hayCambios(inicial, abrirOCerrarDia(inicial, 1, false))).toBe(true);
    expect(hayCambios(inicial, abrirOCerrarDia(inicial, 3, true))).toBe(true);
  });

  it('cerrar y reabrir, o cambiar horas de un dia cerrado, no cuenta', () => {
    const vuelta = abrirOCerrarDia(abrirOCerrarDia(inicial, 1, false), 1, true);
    expect(hayCambios(inicial, vuelta)).toBe(false);
    expect(hayCambios(inicial, cambiarHora(inicial, 4, 'cierre', '20:00'))).toBe(false);
  });
});
