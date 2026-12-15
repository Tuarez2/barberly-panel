import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { claveBarberia } from '@/api/barberias';
import { pedir } from '@/api/cliente';
import type { CuentaPagos, EntradaCuentaPagos } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Input } from '@/componentes/ui/input';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';

const t = textos.cuentaPagos;

export function CuentaDePagos({ barberiaId }: { barberiaId: string }) {
  const cliente = useQueryClient();
  const ruta = `/barberias/${encodeURIComponent(barberiaId)}/cuenta-pagos`;
  const clave = ['cuenta-pagos', barberiaId];
  const [pruebas, confirmarPruebas] = useState(false);
  const token = useRef<HTMLInputElement>(null);
  const tienda = useRef<HTMLInputElement>(null);
  const consulta = useQuery({
    queryKey: clave,
    queryFn: async ({ signal }) =>
      (await pedir<CuentaPagos>(ruta, { autenticado: true, senal: signal })).datos,
  });
  const conexion = useMutation({
    // El cache de mutaciones conserva solo la accion. Las credenciales viven en los campos.
    mutationFn: async (proveedor: 'simulada' | 'payphone') => {
      const cuerpo: EntradaCuentaPagos =
        proveedor === 'simulada'
          ? { proveedor }
          : {
              proveedor,
              token: token.current?.value.trim() ?? '',
              tienda: tienda.current?.value.trim() ?? '',
              pruebas: true,
            };
      const respuesta = await pedir<CuentaPagos>(ruta, {
        metodo: 'PUT',
        autenticado: true,
        cuerpo,
      });
      return respuesta.datos;
    },
    onSuccess: async (cuenta) => {
      cliente.setQueryData(clave, cuenta);
      await cliente.invalidateQueries({ queryKey: claveBarberia(barberiaId) });
    },
    onSettled: () => {
      confirmarPruebas(false);
      if (token.current) token.current.value = '';
      if (tienda.current) tienda.current.value = '';
    },
    retry: false,
    networkMode: 'always',
  });
  const cuenta = consulta.data;
  const error = consulta.error ?? conexion.error;
  return (
    <Card>
      <CardHeader>
        <CardTitle className={tipografia.titulo}>{t.titulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {error ? <AvisoError mensaje={mensajeDeError(error)} /> : null}
        {consulta.isError ? (
          <Button type="button" variant="outline" onClick={() => void consulta.refetch()}>
            {t.reintentar}
          </Button>
        ) : null}
        {cuenta ? (
          <>
            <p className="text-texto-secundario">{t.comision}</p>
            {cuenta.ultimosCuatro ? (
              <p role="status">{t.conectada(cuenta.proveedor, cuenta.ultimosCuatro)}</p>
            ) : null}
            {cuenta.proveedor === 'simulada' && !cuenta.ultimosCuatro ? (
              <Button
                type="button"
                variant="outline"
                disabled={conexion.isPending}
                onClick={() => conexion.mutate('simulada')}
              >
                {t.demo}
              </Button>
            ) : null}
            {cuenta.permitePayphone ? (
              <details>
                <summary className="cursor-pointer text-tinta underline">{t.payphone}</summary>
                <div className="mt-3 grid gap-3">
                  <p>{t.aviso}</p>
                  {cuenta.terminacionPayphone ? (
                    <p role="status">{t.preparada(cuenta.terminacionPayphone)}</p>
                  ) : null}
                  <label>
                    {t.tienda}
                    <Input
                      type="password"
                      form="credenciales-payphone"
                      autoComplete="off"
                      ref={tienda}
                    />
                  </label>
                  <label>
                    {t.token}
                    <Input
                      type="password"
                      form="credenciales-payphone"
                      autoComplete="new-password"
                      ref={token}
                    />
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={pruebas}
                      onChange={(evento) => confirmarPruebas(evento.target.checked)}
                    />
                    {t.confirmacion}
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!pruebas || conexion.isPending}
                    onClick={() => conexion.mutate('payphone')}
                  >
                    {t.guardar}
                  </Button>
                </div>
              </details>
            ) : null}
            <p className="text-texto-secundario">{t.deUna}</p>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
