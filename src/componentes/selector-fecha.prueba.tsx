// SelectorFecha: calendario propio en zonaHoraria de la barbería, marcas de citas,
// fecha mínima y navegación completa por teclado.
import { fireEvent, render, screen } from '@testing-library/react';
import { Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SelectorFecha } from './selector-fecha';

const ZONA = 'America/Guayaquil';

const zonaOriginal = Settings.defaultZone;
const ahoraOriginal = Settings.now;

beforeEach(() => {
  // 2026-12-06 23:30 en Guayaquil = 2026-12-07 13:30 en Tokyo.
  Settings.now = () => Date.parse('2026-12-07T04:30:00Z');
});

afterEach(() => {
  Settings.defaultZone = zonaOriginal;
  Settings.now = ahoraOriginal;
});

describe('SelectorFecha', () => {
  it('muestra cada día con aria-label completo, marca los días con citas y usa zonaHoraria', () => {
    Settings.defaultZone = 'Asia/Tokyo';
    render(
      <SelectorFecha
        aria-label="Fecha"
        value="2026-12-06"
        onChange={vi.fn()}
        zonaHoraria={ZONA}
        citasPorFecha={{ '2026-12-06': 2, '2026-12-07': 1 }}
      />,
    );

    const boton = screen.getByRole('button', { name: 'Fecha' });
    expect(boton).toHaveTextContent('6 de diciembre de 2026');
    fireEvent.click(boton);

    const domingo6 = screen.getByRole('button', { name: 'Domingo 6 de diciembre, 2 citas' });
    expect(domingo6).toHaveAttribute('aria-current', 'date');
    expect(domingo6.querySelector('[data-tiene-citas="true"]')).toBeInTheDocument();

    const lunes7 = screen.getByRole('button', { name: 'Lunes 7 de diciembre, 1 cita' });
    expect(lunes7).not.toHaveAttribute('aria-current');
    expect(lunes7.querySelector('[data-tiene-citas="true"]')).toBeInTheDocument();

    const martes8 = screen.getByRole('button', { name: 'Martes 8 de diciembre' });
    expect(martes8.querySelector('[data-tiene-citas="true"]')).not.toBeInTheDocument();
  });

  it('navega con flechas, Inicio/Fin de semana, RePág/AvPág de mes y elige con Enter', () => {
    const alCambiar = vi.fn();
    const alCambiarMes = vi.fn();
    render(
      <SelectorFecha
        aria-label="Desde"
        value="2026-12-10"
        onChange={alCambiar}
        zonaHoraria={ZONA}
        alCambiarMes={alCambiarMes}
      />,
    );

    const disparador = screen.getByRole('button', { name: 'Desde' });
    fireEvent.click(disparador);

    const jueves10 = screen.getByRole('button', { name: 'Jueves 10 de diciembre' });
    expect(jueves10).toHaveFocus();

    // Flecha derecha -> viernes 11
    fireEvent.keyDown(jueves10, { key: 'ArrowRight' });
    const viernes11 = screen.getByRole('button', { name: 'Viernes 11 de diciembre' });
    expect(viernes11).toHaveFocus();

    // Flecha izquierda -> jueves 10
    fireEvent.keyDown(viernes11, { key: 'ArrowLeft' });
    expect(jueves10).toHaveFocus();

    // Flecha abajo -> jueves 17
    fireEvent.keyDown(jueves10, { key: 'ArrowDown' });
    const jueves17 = screen.getByRole('button', { name: 'Jueves 17 de diciembre' });
    expect(jueves17).toHaveFocus();

    // Flecha arriba -> jueves 10
    fireEvent.keyDown(jueves17, { key: 'ArrowUp' });
    expect(jueves10).toHaveFocus();

    // Inicio de semana -> lunes 7
    fireEvent.keyDown(jueves10, { key: 'Home' });
    const lunes7 = screen.getByRole('button', { name: 'Lunes 7 de diciembre' });
    expect(lunes7).toHaveFocus();

    // Fin de semana -> domingo 13
    fireEvent.keyDown(lunes7, { key: 'End' });
    const domingo13 = screen.getByRole('button', { name: 'Domingo 13 de diciembre' });
    expect(domingo13).toHaveFocus();

    // AvPág -> enero 2027 (miércoles 13 de enero)
    fireEvent.keyDown(domingo13, { key: 'PageDown' });
    expect(screen.getByText('Enero 2027')).toBeInTheDocument();
    expect(alCambiarMes).toHaveBeenLastCalledWith({ desde: '2027-01-01', hasta: '2027-01-31' });
    const miercoles13 = screen.getByRole('button', { name: 'Miércoles 13 de enero' });
    expect(miercoles13).toHaveFocus();

    // RePág -> vuelve a diciembre 2026 (domingo 13 de diciembre)
    fireEvent.keyDown(miercoles13, { key: 'PageUp' });
    expect(screen.getByText('Diciembre 2026')).toBeInTheDocument();
    const domingo13OtraVez = screen.getByRole('button', { name: 'Domingo 13 de diciembre' });
    expect(domingo13OtraVez).toHaveFocus();

    // Enter elige y devuelve el foco al botón
    fireEvent.keyDown(domingo13OtraVez, { key: 'Enter' });
    expect(alCambiar).toHaveBeenCalledWith('2026-12-13');
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(disparador).toHaveFocus();
  });

  it('Escape cierra el calendario y devuelve el foco al botón sin cambiar el valor', () => {
    const alCambiar = vi.fn();
    render(
      <SelectorFecha
        aria-label="Desde"
        value="2026-12-10"
        onChange={alCambiar}
        zonaHoraria={ZONA}
      />,
    );

    const disparador = screen.getByRole('button', { name: 'Desde' });
    fireEvent.click(disparador);
    const jueves10 = screen.getByRole('button', { name: 'Jueves 10 de diciembre' });
    expect(jueves10).toHaveFocus();

    fireEvent.keyDown(jueves10, { key: 'Escape' });
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    expect(alCambiar).not.toHaveBeenCalled();
    expect(disparador).toHaveFocus();
  });

  it('deshabilita días anteriores a minFecha e impide elegirlos con teclado o clic', () => {
    const alCambiar = vi.fn();
    render(
      <SelectorFecha
        aria-label="Hasta"
        value="2026-12-10"
        minFecha="2026-12-10"
        onChange={alCambiar}
        zonaHoraria={ZONA}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hasta' }));
    const miercoles9 = screen.getByRole('button', { name: 'Miércoles 9 de diciembre' });
    expect(miercoles9).toBeDisabled();
    fireEvent.click(miercoles9);
    expect(alCambiar).not.toHaveBeenCalled();

    const jueves10 = screen.getByRole('button', { name: 'Jueves 10 de diciembre' });
    fireEvent.keyDown(jueves10, { key: 'ArrowLeft' });
    expect(jueves10).toHaveFocus();
  });
});
