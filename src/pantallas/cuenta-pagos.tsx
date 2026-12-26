// Cuenta para anticipos dentro de /reglas (D-87, D-88, E4D.BQ D-154 T10.353):
// conectar o cambiar la cuenta de cobro abre DialogoReautenticacion (también con simulada).
// El token y la tienda viven únicamente en los campos (useRef), nunca en el caché, y se conservan
// si falla la contraseña o la API; solo se limpian al guardar con éxito o al cerrar la sección.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { useId, useRef, useState } from 'react';

import { claveBarberia } from '@/api/barberias';
import { pedir } from '@/api/cliente';
import type { CuentaPagos, EntradaCuentaPagos } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { DialogoReautenticacion } from '@/componentes/dialogo-reautenticacion';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { Casilla } from '@/componentes/ui/casilla';
import { Input } from '@/componentes/ui/input';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const t = textos.cuentaPagos;

export function CuentaDePagos({ barberiaId }: { barberiaId: string }) {
  const { perfil } = useSesion();
  const cliente = useQueryClient();
  const ruta = `/barberias/${encodeURIComponent(barberiaId)}/cuenta-pagos`;
  const clave = ['cuenta-pagos', barberiaId];
  const [pruebas, confirmarPruebas] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [errorCampos, setErrorCampos] = useState<string | null>(null);
  const [proveedorPendiente, setProveedorPendiente] = useState<'simulada' | 'payphone' | null>(
    null,
  );
  const idPayphone = useId();
  const token = useRef<HTMLInputElement>(null);
  const tienda = useRef<HTMLInputElement>(null);

  const consulta = useQuery({
    queryKey: clave,
    queryFn: async ({ signal }) =>
      (await pedir<CuentaPagos>(ruta, { autenticado: true, senal: signal })).datos,
  });

  const metodoAcceso = perfil ? almacenSesion.metodoAcceso(perfil.id) : null;
  const correo = perfil?.correo ?? '';

  function abrirConfirmacion(proveedor: 'simulada' | 'payphone') {
    setErrorCampos(null);
    if (proveedor === 'payphone') {
      const valorToken = token.current?.value.trim() ?? '';
      const valorTienda = tienda.current?.value.trim() ?? '';
      if (!valorToken || !valorTienda) {
        setErrorCampos(t.camposRequeridos);
        return;
      }
    }
    setProveedorPendiente(proveedor);
  }

  const cuenta = consulta.data;
  return (
    <Card>
      <CardHeader>
        <CardTitle className={tipografia.titulo}>{t.titulo}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {consulta.error ? <AvisoError mensaje={mensajeDeError(consulta.error)} /> : null}
        {errorCampos ? <AvisoError mensaje={errorCampos} /> : null}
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
                disabled={proveedorPendiente !== null}
                onClick={() => abrirConfirmacion('simulada')}
              >
                {t.demo}
              </Button>
            ) : null}
            {cuenta.permitePayphone ? (
              <section className="rounded-boton border border-borde">
                <Button
                  type="button"
                  variant="ghost"
                  className="w-full justify-between text-left"
                  aria-expanded={abierto}
                  aria-controls={idPayphone}
                  onClick={() => {
                    if (abierto) {
                      setErrorCampos(null);
                      confirmarPruebas(false);
                      if (token.current) token.current.value = '';
                      if (tienda.current) tienda.current.value = '';
                    }
                    setAbierto(!abierto);
                  }}
                >
                  {t.payphone}
                  <ChevronDown
                    aria-hidden="true"
                    strokeWidth={1.75}
                    className={cn(
                      'motion-safe:transition-transform motion-safe:duration-(--duracion-rapida)',
                      abierto && 'rotate-180',
                    )}
                  />
                </Button>
                <div id={idPayphone} hidden={!abierto}>
                  <div className="grid gap-3 border-t border-borde p-3">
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
                        onChange={() => setErrorCampos(null)}
                      />
                    </label>
                    <label>
                      {t.token}
                      <Input
                        type="password"
                        form="credenciales-payphone"
                        autoComplete="new-password"
                        ref={token}
                        onChange={() => setErrorCampos(null)}
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      <Casilla
                        checked={pruebas}
                        onChange={(evento) => confirmarPruebas(evento.target.checked)}
                      />
                      {t.confirmacion}
                    </label>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={!pruebas || proveedorPendiente !== null}
                      onClick={() => abrirConfirmacion('payphone')}
                    >
                      {t.guardar}
                    </Button>
                  </div>
                </div>
              </section>
            ) : null}
            <p className="text-texto-secundario">{t.deUna}</p>
          </>
        ) : null}

        <DialogoReautenticacion
          abierto={proveedorPendiente !== null}
          alCambiarAbierto={(siguiente) => {
            if (!siguiente) setProveedorPendiente(null);
          }}
          titulo={t.dialogoTitulo}
          descripcion={t.dialogoDescripcion}
          correo={correo}
          metodoAcceso={metodoAcceso}
          varianteBoton="default"
          etiquetaBotonCorreo={t.dialogoBotonCorreo}
          etiquetaBotonGoogle={t.dialogoBotonGoogle}
          etiquetaCargando={t.dialogoCargando}
          alConfirmar={async (sesionFirebase) => {
            if (!proveedorPendiente) return;
            const cuerpo: EntradaCuentaPagos =
              proveedorPendiente === 'simulada'
                ? { proveedor: 'simulada', idToken: sesionFirebase.idToken }
                : {
                    proveedor: 'payphone',
                    token: token.current?.value.trim() ?? '',
                    tienda: tienda.current?.value.trim() ?? '',
                    pruebas: true,
                    idToken: sesionFirebase.idToken,
                  };
            const respuesta = await pedir<CuentaPagos>(ruta, {
              metodo: 'PUT',
              autenticado: true,
              cuerpo,
            });
            // Solo al guardar con éxito se limpian los campos de credenciales.
            confirmarPruebas(false);
            if (token.current) token.current.value = '';
            if (tienda.current) tienda.current.value = '';
            cliente.setQueryData(clave, respuesta.datos);
            avisarExito(t.guardadaOk);
            void cliente.invalidateQueries({ queryKey: claveBarberia(barberiaId) });
          }}
        />
      </CardContent>
    </Card>
  );
}
