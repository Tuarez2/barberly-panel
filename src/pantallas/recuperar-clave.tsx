// /recuperar-clave (AUT-07, D-40, D-81, sin nodo): solicita a la API el correo propio de
// recuperacion hacia /accion-cuenta (202 neutro). Siempre el mismo mensaje, exista o no la cuenta;
// solo la falta de red o el exceso de intentos se avisan como error.
import { Mail } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { ErrorApi } from '@/api/cliente';
import { esquemaCorreo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { enviarRecuperacion } from '@/firebase/acceso';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { codigoFirebase, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const esquemaFormulario = z.object({ correo: esquemaCorreo });
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

// Errores que no dicen nada de la cuenta.
const AVISABLES_API = new Set(['SIN_CONEXION', 'DEMASIADAS_SOLICITUDES']);
const AVISABLES_FIREBASE = new Set(['auth/network-request-failed', 'auth/too-many-requests']);

export function RecuperarClave() {
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { correo: '' },
  });

  const mutacion = useMutation({
    mutationFn: async ({ correo }: Salida) => {
      try {
        await enviarRecuperacion(correo);
      } catch (error) {
        if (error instanceof ErrorApi && AVISABLES_API.has(error.codigo)) throw error;
        if (AVISABLES_FIREBASE.has(codigoFirebase(error) ?? '')) throw error;
      }
    },
  });

  const t = textos.recuperarClave;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo} contexto={null}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
          {mutacion.isSuccess ? <AvisoExito mensaje={t.enviado} /> : null}
          <CampoTexto
            control={formulario.control}
            nombre="correo"
            etiqueta={t.correo}
            type="email"
            icono={Mail}
            autoComplete="email"
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.enviando : t.enviar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.volver}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
