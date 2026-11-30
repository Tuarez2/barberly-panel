// /completar-perfil (D-40, AUT-05, sin nodo): el canje creo el usuario sin telefono (perfilCompleto
// falso). Pide nombre y telefono con PATCH /usuarios/yo y vuelve a pedir GET /usuarios/yo; con el
// perfil completo, la proteccion de rutas lo deja entrar.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { esquemaNombre, esquemaTelefono } from '@/api/contrato';
import { editarPerfil } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';

// Los dos obligatorios, con las reglas de PATCH /usuarios/yo (§11.4).
const esquemaFormulario = z.object({ nombre: esquemaNombre, telefono: esquemaTelefono });
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const CAMPOS = ['nombre', 'telefono'] as const;

export function CompletarPerfil() {
  const { perfil, recargarPerfil } = useSesion();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { nombre: perfil?.nombre ?? '', telefono: perfil?.telefono ?? '' },
  });

  const mutacion = useMutation({
    mutationFn: async (datos: Salida) => {
      await editarPerfil(datos);
      await recargarPerfil();
    },
    onError: (error) => {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  const t = textos.completarPerfil;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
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
            placeholder={t.ejemploTelefono}
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.guardando : t.guardar}
          </Button>
          <BotonCerrarSesion variante="outline" />
        </form>
      </Form>
    </MarcoAcceso>
  );
}
