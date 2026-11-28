// /registro (HU-AUT-01, AUT-01, D-14; nodo 13:637, con errores 13:671): mismas validaciones del
// contrato; la API valida de nuevo. Abre la sesion y la proteccion de rutas decide a donde entra.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';

import { registrar } from '@/api/autenticacion';
import { esquemaRegistro } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { DISPOSITIVO, useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

const esquemaFormulario = esquemaRegistro.omit({ dispositivo: true });
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const CAMPOS = ['nombre', 'correo', 'telefono', 'clave'] as const;

export function Registro() {
  const { entrar } = useSesion();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { nombre: '', correo: '', telefono: '', clave: '' },
  });

  const mutacion = useMutation({
    mutationFn: (datos: Salida) => registrar({ ...datos, dispositivo: DISPOSITIVO }),
    onSuccess: entrar,
    onError: (error) => {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  return (
    <MarcoAcceso titulo={textos.registro.titulo} subtitulo={textos.registro.subtitulo}>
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
            etiqueta={textos.registro.nombre}
            autoComplete="name"
          />
          <CampoTexto
            control={formulario.control}
            nombre="correo"
            etiqueta={textos.registro.correo}
            type="email"
            autoComplete="email"
          />
          <CampoTexto
            control={formulario.control}
            nombre="telefono"
            etiqueta={textos.registro.telefono}
            type="tel"
            autoComplete="tel"
            placeholder={textos.registro.ejemploTelefono}
          />
          <CampoTexto
            control={formulario.control}
            nombre="clave"
            etiqueta={textos.registro.clave}
            ayuda={textos.registro.ayudaClave}
            type="password"
            autoComplete="new-password"
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? textos.registro.creando : textos.registro.crear}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {textos.registro.conCuenta}{' '}
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-texto-primario hover:underline"
            >
              {textos.registro.iniciarSesion}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
