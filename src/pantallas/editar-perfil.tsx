// /perfil/editar (AUT-05; nodo 11:667): nombre y telefono con las reglas del registro; el correo no
// cambia en el MVP. La API valida de nuevo y normaliza el telefono.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';

import { esquemaEdicionPerfil } from '@/api/contrato';
import { editarPerfil } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { AvisoExito } from '@/componentes/aviso-exito';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

type Entrada = z.input<typeof esquemaEdicionPerfil>;
type Salida = z.output<typeof esquemaEdicionPerfil>;

const CAMPOS = ['nombre', 'telefono'] as const;

export function EditarPerfil() {
  const { perfil, recargarPerfil } = useSesion();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaEdicionPerfil),
    defaultValues: { nombre: perfil?.nombre ?? '', telefono: perfil?.telefono ?? '' },
  });

  const mutacion = useMutation({
    mutationFn: editarPerfil,
    onSuccess: async (usuario) => {
      formulario.reset({ nombre: usuario.nombre, telefono: usuario.telefono ?? '' });
      // Si falla, el formulario ya muestra los datos guardados.
      await recargarPerfil().catch(() => undefined);
    },
    onError: (error) => {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  const t = textos.editarPerfil;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
          {mutacion.isSuccess ? <AvisoExito mensaje={t.guardado} /> : null}
          <CampoTexto
            control={formulario.control}
            nombre="nombre"
            etiqueta={t.nombre}
            autoComplete="name"
          />
          <CampoTexto
            control={formulario.control}
            nombre="telefono"
            etiqueta={t.telefono}
            type="tel"
            autoComplete="tel"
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
