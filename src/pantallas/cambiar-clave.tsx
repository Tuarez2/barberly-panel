// /perfil/clave (AUT-06, D-05, D-16; nodo 11:693). Con la actual incorrecta la API responde
// CREDENCIALES_INVALIDAS: se muestra junto al campo y la sesion sigue abierta. Tras 5 fallos en 15
// minutos, DEMASIADAS_SOLICITUDES.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';

import { ErrorApi } from '@/api/cliente';
import { esquemaCambioClave } from '@/api/contrato';
import { cambiarClave } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

type Entrada = z.input<typeof esquemaCambioClave>;
type Salida = z.output<typeof esquemaCambioClave>;

const CAMPOS = ['claveActual', 'claveNueva'] as const;

const esActualIncorrecta = (error: unknown) =>
  error instanceof ErrorApi && error.codigo === 'CREDENCIALES_INVALIDAS';

export function CambiarClave() {
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaCambioClave),
    defaultValues: { claveActual: '', claveNueva: '' },
  });

  const t = textos.cambiarClave;

  const mutacion = useMutation({
    mutationFn: cambiarClave,
    onSuccess: () => formulario.reset(),
    onError: (error) => {
      if (esActualIncorrecta(error)) {
        formulario.setError('claveActual', { message: t.actualIncorrecta });
        return;
      }
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  const errorGeneral = mutacion.isError && !esActualIncorrecta(mutacion.error);

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
        >
          {errorGeneral ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
          {mutacion.isSuccess ? <AvisoExito mensaje={t.guardada} /> : null}
          <CampoTexto
            control={formulario.control}
            nombre="claveActual"
            etiqueta={t.claveActual}
            type="password"
            autoComplete="current-password"
          />
          <CampoTexto
            control={formulario.control}
            nombre="claveNueva"
            etiqueta={t.claveNueva}
            ayuda={t.ayudaClave}
            type="password"
            autoComplete="new-password"
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.guardando : t.guardar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link to="/" className="font-semibold text-texto-primario hover:underline">
              {textos.volverInicio}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
