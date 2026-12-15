// /registrar-barberia (HU-AUT-03, AUT-10, D-13; nodo 22:1922): cualquier usuario con sesion. Mismas
// validaciones del contrato; la API valida de nuevo. Al crearla, elige la membresia nueva como
// barberia activa (AUT-09), vuelve a pedir GET /usuarios/yo y entra a /.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import type { z } from 'zod';

import { registrarBarberia } from '@/api/barberias';
import { esquemaRegistroBarberia } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoAreaTexto } from '@/componentes/campo-area-texto';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

type Entrada = z.input<typeof esquemaRegistroBarberia>;
type Salida = z.output<typeof esquemaRegistroBarberia>;

const CAMPOS = ['nombre', 'direccion', 'telefono', 'descripcion'] as const;

export function RegistrarBarberia() {
  const { guardarMembresia, recargarPerfil } = useSesion();
  const navegar = useNavigate();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaRegistroBarberia),
    defaultValues: { nombre: '', direccion: '', telefono: '', descripcion: '' },
  });

  // Membresia nueva ya creada que aun no aparece en GET /usuarios/yo: no se vuelve a enviar el
  // formulario (crearia otra barberia); solo se reintenta recargar el perfil.
  const [sinConfirmar, setSinConfirmar] = useState<string | null>(null);

  const abrir = async (membresiaId: string) => {
    const perfil = await recargarPerfil().catch(() => null);
    if (perfil?.membresias.some((membresia) => membresia.id === membresiaId)) {
      setSinConfirmar(null);
      await navegar('/', { replace: true });
      return;
    }
    setSinConfirmar(membresiaId);
  };

  const mutacion = useMutation({
    // La descripcion vacia queda null en el contrato; la API la espera ausente o como texto.
    mutationFn: ({ descripcion, ...datos }: Salida) =>
      registrarBarberia(descripcion ? { ...datos, descripcion } : datos),
    // AUT-09: el id viene en la respuesta 201 y se guarda antes de recargar el perfil.
    onSuccess: async (barberia) => {
      guardarMembresia(barberia.membresia.id);
      await abrir(barberia.membresia.id);
    },
    onError: (error) => {
      for (const [campo, mensaje] of Object.entries(erroresPorCampo(error))) {
        const conocido = CAMPOS.find((nombre) => nombre === campo);
        if (conocido) formulario.setError(conocido, { message: mensaje });
      }
    },
  });

  const t = textos.registrarBarberia;
  const [reintentando, setReintentando] = useState(false);

  if (sinConfirmar) {
    return (
      <MarcoAcceso titulo={t.titulo}>
        <div className="grid gap-4">
          <AvisoError mensaje={t.sinConfirmar} />
          <Button
            type="button"
            disabled={reintentando}
            aria-busy={reintentando}
            onClick={() => {
              setReintentando(true);
              void abrir(sinConfirmar).finally(() => setReintentando(false));
            }}
          >
            {t.reintentar}
          </Button>
        </div>
      </MarcoAcceso>
    );
  }

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
          <CampoTexto control={formulario.control} nombre="nombre" etiqueta={t.nombre} />
          <CampoTexto
            control={formulario.control}
            nombre="direccion"
            etiqueta={t.direccion}
            autoComplete="street-address"
          />
          <CampoTexto
            control={formulario.control}
            nombre="telefono"
            etiqueta={t.telefono}
            type="tel"
            autoComplete="tel"
            placeholder={t.ejemploTelefono}
          />
          <CampoAreaTexto
            control={formulario.control}
            nombre="descripcion"
            etiqueta={t.descripcion}
            ayuda={t.ayudaDescripcion}
          />
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.registrando : t.registrar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link to="/" className="font-semibold text-tinta underline underline-offset-4">
              {t.volver}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
