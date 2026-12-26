// Sección y diálogo "Eliminar cuenta" dentro de /perfil (D-56, RNF-22, RN-CTA-B, RN-CTA-C, D-153):
// reutiliza DialogoReautenticacion. Si la API responde PROPIETARIO_CON_BARBERIA_ACTIVA (409),
// explica las dos salidas (cerrar o transferir) y enlaza a /barberia/propiedad.
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { ErrorApi } from '@/api/cliente';
import { CONFIRMACION_ELIMINAR_CUENTA } from '@/api/contrato';
import { eliminarCuenta } from '@/api/usuarios';
import { DialogoReautenticacion } from '@/componentes/dialogo-reautenticacion';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import type { MetodoAcceso } from '@/sesion/almacen-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

const t = textos.editarPerfil.eliminar;

interface Props {
  correo: string;
  metodoAcceso: MetodoAcceso | null;
}

export function SeccionEliminarCuenta({ correo, metodoAcceso }: Props) {
  const { salir, marcarCierreManual } = useSesion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);

  return (
    <Card className="min-w-0 border-error/40">
      <CardContent className="flex min-w-0 flex-wrap items-center justify-between gap-4">
        <div className="grid min-w-0 gap-1">
          <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.titulo}</h2>
          <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.subtitulo}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full border-error/60 text-error hover:bg-error/10 sm:w-auto"
          onClick={() => setAbierto(true)}
        >
          <Trash2 aria-hidden="true" strokeWidth={1.75} />
          {t.botonAbrir}
        </Button>

        <DialogoReautenticacion
          abierto={abierto}
          alCambiarAbierto={setAbierto}
          titulo={t.titulo}
          descripcion={t.subtitulo}
          correo={correo}
          metodoAcceso={metodoAcceso}
          palabraConfirmacion={CONFIRMACION_ELIMINAR_CUENTA}
          etiquetaConfirmacion={t.confirmacionEtiqueta}
          ayudaConfirmacion={t.confirmacionAyuda}
          errorConfirmacionTexto={t.confirmacionError}
          varianteBoton="destructive"
          etiquetaBotonCorreo={t.botonCorreo}
          etiquetaBotonGoogle={t.botonGoogle}
          etiquetaCargando={t.cargando}
          etiquetaCancelar={t.cancelar}
          contenido={
            <div className="grid gap-2 rounded-chico border border-borde bg-fondo p-4">
              <p className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>{t.quePasaTitulo}</p>
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.seBorra}</p>
              <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.seConserva}</p>
              <p className={cn(tipografia.textoChico, 'font-semibold text-tinta')}>
                {t.condiciones}
              </p>
            </div>
          }
          alConfirmar={async (sesionFirebase) => {
            await eliminarCuenta({
              confirmacion: CONFIRMACION_ELIMINAR_CUENTA,
              idToken: sesionFirebase.idToken,
            });
            // D-147 (T10.330): cuenta eliminada, desde aqui es salida manual aunque llegue un 401.
            marcarCierreManual();
            // Si la API ya anonimizó la cuenta (204), un error en deleteUser no impide cerrar la sesión.
            await sesionFirebase.eliminarCuentaFirebase().catch(() => undefined);
            await salir();
            void navegar('/iniciar-sesion', { replace: true });
          }}
          renderizarErrorExtra={(error) => {
            if (
              !(error instanceof ErrorApi) ||
              error.codigo !== 'PROPIETARIO_CON_BARBERIA_ACTIVA'
            ) {
              return null;
            }
            return (
              <div className="grid gap-2 rounded-chico border border-borde bg-fondo p-3">
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.barberiaActivaAyuda}
                </p>
                <Button asChild variant="outline" size="sm" className="w-fit">
                  <Link to="/barberia/propiedad" onClick={() => setAbierto(false)}>
                    {t.irAPropiedad}
                  </Link>
                </Button>
              </div>
            );
          }}
        />
      </CardContent>
    </Card>
  );
}
