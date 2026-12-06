import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { colores } from '@/tema';

import { Button } from './button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

function luminancia(hex: string): number {
  const limpio = hex.replace('#', '');
  const canales = [0, 2, 4].map((i) => {
    const v = parseInt(limpio.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * canales[0] + 0.7152 * canales[1] + 0.0722 * canales[2];
}

function contraste(a: string, b: string): number {
  const l1 = luminancia(a);
  const l2 = luminancia(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('Button deshabilitado y Tabs sin barra vertical', () => {
  it('el botón primario deshabilitado sin cambios usa gris neutro y mantiene el estado de carga (aria-busy)', () => {
    render(
      <>
        <Button disabled>Guardar</Button>
        <Button disabled aria-busy="true">
          Guardando…
        </Button>
      </>,
    );

    const sinCambios = screen.getByRole('button', { name: 'Guardar' });
    expect(sinCambios.className).toContain('disabled:not-[aria-busy=true]:bg-borde');
    expect(sinCambios.className).toContain('disabled:not-[aria-busy=true]:text-texto-secundario');
    expect(sinCambios.className).toContain('disabled:not-[aria-busy=true]:opacity-100');

    const guardando = screen.getByRole('button', { name: 'Guardando…' });
    expect(guardando).toHaveAttribute('aria-busy', 'true');
    expect(guardando.className).toContain('bg-primario');
    expect(guardando.className).toContain('disabled:opacity-50');
  });

  it('el contraste del botón deshabilitado (texto-secundario sobre borde) cumple WCAG AA en claro y oscuro', () => {
    expect(
      contraste(colores.claro.colorTextoSecundario, colores.claro.colorBorde),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contraste(colores.oscuro.colorTextoSecundario, colores.oscuro.colorBorde),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('TabsList oculta el scroll vertical y TabsTrigger no desborda con margen negativo', () => {
    render(
      <Tabs defaultValue="uno">
        <TabsList>
          <TabsTrigger value="uno">Uno</TabsTrigger>
        </TabsList>
        <TabsContent value="uno">Contenido</TabsContent>
      </Tabs>,
    );

    const lista = screen.getByRole('tablist');
    expect(lista.className).toContain('overflow-x-auto');
    expect(lista.className).toContain('overflow-y-hidden');
    expect(screen.getByRole('tab', { name: 'Uno' }).className).not.toContain('-mb-px');
  });
});
