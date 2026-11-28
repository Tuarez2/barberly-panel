// /iniciar-sesion (HU-AUT-02, AUT-02, D-16; nodo 13:555). Estados: credenciales invalidas (13:581)
// y demasiados intentos (13:609). Al entrar, la proteccion de rutas decide entre / y /sin-acceso.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';

import { iniciarSesion } from '@/api/autenticacion';
import { esquemaInicioSesion } from '@/api/contrato';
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

const esquemaFormulario = esquemaInicioSesion.omit({ dispositivo: true });
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

export function IniciarSesion() {
  const { entrar } = useSesion();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { correo: '', clave: '' },
  });

  const mutacion = useMutation({
    mutationFn: (datos: Salida) => iniciarSesion({ ...datos, dispositivo: DISPOSITIVO }),
    onSuccess: entrar,
    onError: (error) => {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        if (campo === 'correo' || campo === 'clave')
          formulario.setError(campo, { message: mensaje });
      }
    },
  });

  return (
    <MarcoAcceso titulo={textos.inicioSesion.titulo} subtitulo={textos.inicioSesion.subtitulo}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
          <CampoTexto
            control={formulario.control}
            nombre="correo"
            etiqueta={textos.inicioSesion.correo}
            type="email"
            autoComplete="email"
          />
          <CampoTexto
            control={formulario.control}
            nombre="clave"
            etiqueta={textos.inicioSesion.clave}
            type="password"
            autoComplete="current-password"
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? textos.inicioSesion.entrando : textos.inicioSesion.entrar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {textos.inicioSesion.sinCuenta}{' '}
            <Link to="/registro" className="font-semibold text-texto-primario hover:underline">
              {textos.inicioSesion.crearCuenta}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
