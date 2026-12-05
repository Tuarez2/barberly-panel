// /perfil (AUT-05; nodo 11:667): nombre y telefono con las reglas del registro; el correo no
// cambia en el MVP. La API valida de nuevo y normaliza el telefono.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { esquemaEdicionPerfil } from '@/api/contrato';
import { editarPerfil } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { CampoTexto } from '@/componentes/campo-texto';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Form } from '@/componentes/ui/form';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';

type Entrada = z.input<typeof esquemaEdicionPerfil>;
type Salida = z.output<typeof esquemaEdicionPerfil>;

const CAMPOS = ['nombre', 'telefono'] as const;
const ID_FORMULARIO = 'formulario-perfil';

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
      avisarExito(t.guardado);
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
  const hayCambios = formulario.formState.isDirty;
  const guardar = formulario.handleSubmit((datos) => mutacion.mutate(datos));

  return (
    <Pagina
      titulo={t.titulo}
      acciones={
        <Button
          type="submit"
          form={ID_FORMULARIO}
          disabled={!hayCambios || mutacion.isPending}
          aria-busy={mutacion.isPending}
        >
          {mutacion.isPending ? textos.guardado.guardando : textos.guardado.guardar}
        </Button>
      }
    >
      <Card>
        <CardContent>
          <Form {...formulario}>
            <form
              id={ID_FORMULARIO}
              noValidate
              className="grid gap-4 lg:grid-cols-2"
              onSubmit={(evento) => void guardar(evento)}
            >
              {mutacion.isError ? (
                <div className="lg:col-span-2">
                  <AvisoError mensaje={mensajeDeError(mutacion.error)} />
                </div>
              ) : null}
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
            </form>
          </Form>
        </CardContent>
      </Card>
      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => formulario.reset()}
        alGuardar={() => void guardar()}
      />
    </Pagina>
  );
}
