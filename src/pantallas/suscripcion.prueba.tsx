import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { Suscripcion } from '@/api/contrato';
import { conSesionGuardada, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { renderizarPanel } from '@/pruebas/renderizar';

const propia = membresia('PROPIETARIO', 'Barbería Centro', 1);
const ruta = `/barberias/${propia.barberia.id}/suscripcion`;
const datos: Suscripcion = {
  plan: 'PRO',
  estado: 'GRACIA',
  venceEn: '2027-01-19T15:00:00.000Z',
  graciaVenceEn: '2027-01-19T15:00:00.000Z',
  diasRestantes: 3,
  funcionalidades: ['REPORTES'],
  limiteBarberos: 10,
  precios: { BASICO: null, PRO: null },
  pagoSimulado: true,
  barberos: [1, 2, 3, 4].map((numero) => ({
    id: `6f1c2a40-0000-4000-8000-00000000080${numero}`,
    nombre: `Barbero ${numero}`,
    propietario: false,
    citasFuturas: numero,
  })),
};

it('D-98 muestra la gracia y exige elegir perfiles al pasar a Básico', async () => {
  const api = conSesionGuardada(perfilCon([propia]));
  api.responder(`GET ${ruta}`, () => json({ datos }));
  api.responder(`POST ${ruta}/pago`, () =>
    json({ datos: { url: 'https://api.example.org/prueba' } }, 201),
  );
  renderizarPanel('/suscripcion');

  expect(await screen.findByText('Te quedan 3 días de gracia para activar un plan.')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Básico' }));
  expect(screen.getByRole('button', { name: 'Pagar' })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: /Barbero 1/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Barbero 2/ }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Barbero 3/ }));
  expect(screen.getByRole('checkbox', { name: /Barbero 4/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));
  expect(await screen.findByRole('link', { name: 'Abrir pago de prueba' })).toHaveAttribute(
    'href',
    'https://api.example.org/prueba',
  );
  expect(api.solicitudes(`POST ${ruta}/pago`)[0]?.cuerpo).toEqual({
    plan: 'BASICO',
    perfilesActivos: datos.barberos.slice(0, 3).map(({ id }) => id),
  });
});

it('D-98 mantiene la activación manual accesible con la barbería suspendida', async () => {
  const api = conSesionGuardada(perfilCon([propia]));
  api.responder(`GET ${ruta}`, () =>
    json({
      datos: {
        ...datos,
        estado: 'SUSPENDIDA',
        pagoSimulado: false,
        diasRestantes: 0,
        venceEn: null,
        funcionalidades: [],
      },
    }),
  );
  renderizarPanel('/suscripcion');

  expect(await screen.findByText(/Contacta al equipo de Barlis/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Pagar' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'Básico' }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Barbero 1/ }));
  const seleccion = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: /Comparte esta selección/,
  });
  expect(seleccion.value).toContain(datos.barberos[0]!.id);
});

it('D-157: cuando un cambio de plan apaga barberos invalida agenda y disponibilidad', async () => {
  let respuesta: Suscripcion = datos;
  const api = conSesionGuardada(perfilCon([propia]));
  api.responder(`GET ${ruta}`, () => json({ datos: respuesta }));
  const { clienteConsultas } = renderizarPanel('/suscripcion');

  expect(await screen.findByText(/Te quedan 3 días/)).toBeTruthy();

  const espiaInvalidar = vi.spyOn(clienteConsultas, 'invalidateQueries');
  // Simulamos que el cambio a Básico apagó al 4.º barbero.
  respuesta = {
    ...datos,
    plan: 'BASICO',
    estado: 'ACTIVA',
    limiteBarberos: 3,
    barberos: datos.barberos.slice(0, 3),
  };
  await act(async () => {
    await clienteConsultas.refetchQueries({ queryKey: ['suscripcion', propia.barberia.id] });
  });

  await waitFor(() => {
    expect(espiaInvalidar).toHaveBeenCalledWith({
      queryKey: ['barberias', propia.barberia.id, 'agenda'],
    });
    expect(espiaInvalidar).toHaveBeenCalledWith({
      queryKey: ['barberias', propia.barberia.id, 'disponibilidad'],
    });
  });
});
