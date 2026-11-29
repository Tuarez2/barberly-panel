// /recuperar-clave (AUT-07, D-40, sin nodo): Firebase envia el enlace con sendPasswordResetEmail, sin
// endpoint de la API. Siempre el mismo mensaje, exista o no la cuenta; solo la falta de red o el
// exceso de intentos se avisan como error.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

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
const AVISABLES = ['auth/network-request-failed', 'auth/too-many-requests'];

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
        if (AVISABLES.includes(codigoFirebase(error) ?? '')) throw error;
      }
    },
  });

  const t = textos.recuperarClave;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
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
            autoComplete="email"
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.enviando : t.enviar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-texto-primario hover:underline"
            >
              {t.volver}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
