// /completar-perfil (D-40, D-53, AUT-05, E4D.BS D-151 T10.342): para un propietario sin teléfono
// mantiene exactamente el flujo actual (nombre y teléfono). Para quien aún no es propietario no pide
// teléfono y muestra únicamente lo que falta (nombre válido y/o aceptación de términos). Si faltan
// términos, llama PRIMERO a POST /usuarios/yo/aceptar-terminos y DESPUÉS a PATCH /usuarios/yo.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import {
  esquemaNombre,
  limpiarCelular,
  mostrarCelular,
  NOMBRE_MAXIMO,
  VERSION_TERMINOS_VIGENTE,
} from '@/api/contrato';
import { aceptarTerminos, editarPerfil } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { BotonCerrarSesion } from '@/componentes/boton-cerrar-sesion';
import { CampoTexto } from '@/componentes/campo-texto';
import { CasillaTerminos } from '@/componentes/casilla-terminos';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { requisitosPerfilPanel } from '@/sesion/guardias';
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { nombreInicialPerfil } from '@/utilidades/nombre-perfil';
import { esquemaCelular } from '@/utilidades/telefono';

interface ValoresFormulario {
  nombre: string;
  telefono: string;
}

const CAMPOS = ['nombre', 'telefono'] as const;

function construirEsquema(pedirNombre: boolean, pedirTelefono: boolean) {
  return z.object({
    nombre: pedirNombre
      ? z
          .string()
          .refine((valor) => valor.trim() !== '', textos.completarPerfil.nombreObligatorio)
          .pipe(esquemaNombre)
      : z.string(),
    telefono: pedirTelefono ? esquemaCelular(textos.errorCelular) : z.string(),
  });
}

export function CompletarPerfil() {
  const { perfil, recargarPerfil } = useSesion();
  const requisitos = perfil ? requisitosPerfilPanel(perfil) : null;
  const esPropietario = requisitos?.esPropietario ?? false;
  // Propietario sin teléfono conserva nombre + teléfono como hoy; quien aún no es propietario ve
  // únicamente lo que falta (nombre y/o términos, nunca teléfono).
  const pedirTelefono = requisitos?.faltaTelefono ?? false;
  const pedirNombre = esPropietario ? true : (requisitos?.faltaNombre ?? false);
  const requiereTerminos = requisitos?.faltanTerminos ?? false;

  const [terminosMarcados, setTerminosMarcados] = useState(false);
  const [errorTerminos, setErrorTerminos] = useState<string | undefined>();

  const esquema = useMemo(
    () => construirEsquema(pedirNombre, pedirTelefono),
    [pedirNombre, pedirTelefono],
  );

  const formulario = useForm<ValoresFormulario, unknown, ValoresFormulario>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nombre: nombreInicialPerfil(perfil?.nombre),
      telefono: mostrarCelular(perfil?.telefono ?? ''),
    },
  });

  const mutacion = useMutation({
    mutationFn: async (datos: ValoresFormulario) => {
      // D-53, RN-CTA-A: PATCH /usuarios/yo no esta en la lista blanca de TERMINOS_PENDIENTES;
      // se aceptan los terminos vigentes primero y luego se guarda el perfil si hace falta.
      if (requiereTerminos) {
        await aceptarTerminos(perfil?.versionTerminosVigente ?? VERSION_TERMINOS_VIGENTE);
      }
      if (pedirNombre || pedirTelefono) {
        const cambios: { nombre?: string; telefono?: string } = {};
        if (pedirNombre) cambios.nombre = datos.nombre;
        if (pedirTelefono) cambios.telefono = datos.telefono;
        await editarPerfil(cambios);
      }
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
  const subtitulo = pedirTelefono
    ? t.subtitulo
    : pedirNombre && requiereTerminos
      ? t.subtituloNombreYTerminos
      : pedirNombre
        ? t.subtituloNombre
        : t.subtituloTerminos;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={subtitulo}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit((datos) => {
            if (requiereTerminos && !terminosMarcados) {
              setErrorTerminos(textos.terminos.obligatorio);
              return;
            }
            setErrorTerminos(undefined);
            mutacion.mutate(datos);
          })}
        >
          {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
          {pedirNombre ? (
            <CampoTexto
              control={formulario.control}
              nombre="nombre"
              etiqueta={t.nombre}
              autoComplete="name"
              maxLength={NOMBRE_MAXIMO}
            />
          ) : null}
          {pedirTelefono ? (
            <CampoTexto
              control={formulario.control}
              nombre="telefono"
              etiqueta={t.telefono}
              type="tel"
              autoComplete="tel"
              limpiar={limpiarCelular}
              placeholder={t.ejemploTelefono}
            />
          ) : null}
          {requiereTerminos ? (
            <CasillaTerminos
              marcado={terminosMarcados}
              alCambiar={(valor) => {
                setTerminosMarcados(valor);
                if (valor) setErrorTerminos(undefined);
              }}
              error={errorTerminos}
              deshabilitado={mutacion.isPending}
            />
          ) : null}
          <Button type="submit" disabled={mutacion.isPending} aria-busy={mutacion.isPending}>
            {mutacion.isPending ? t.guardando : t.guardar}
          </Button>
          <BotonCerrarSesion variante="outline" />
        </form>
      </Form>
    </MarcoAcceso>
  );
}
