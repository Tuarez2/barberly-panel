// /completar-perfil (D-40, D-53, AUT-05, sin nodo): el canje creo el usuario sin telefono
// (perfilCompleto falso). Si aun no acepto terminos vigentes, pide la casilla obligatoria y llama
// PRIMERO a POST /usuarios/yo/aceptar-terminos y DESPUES a PATCH /usuarios/yo (RN-CTA-A).
// T8.31: un nombre por defecto ("Cliente" o "Usuario") no se precarga: el campo empieza vacio y es
// obligatorio.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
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
import { useSesion } from '@/sesion/proveedor-sesion';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { nombreInicialPerfil } from '@/utilidades/nombre-perfil';
import { esquemaCelular } from '@/utilidades/telefono';

// Los dos obligatorios, con las reglas de PATCH /usuarios/yo (§11.4).
const esquemaFormulario = z.object({
  nombre: z
    .string()
    .refine((valor) => valor.trim() !== '', textos.completarPerfil.nombreObligatorio)
    .pipe(esquemaNombre),
  telefono: esquemaCelular(textos.errorCelular),
});
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const CAMPOS = ['nombre', 'telefono'] as const;

export function CompletarPerfil() {
  const { perfil, recargarPerfil } = useSesion();
  const requiereTerminos = perfil?.terminosVigentes === false;
  const [terminosMarcados, setTerminosMarcados] = useState(false);
  const [errorTerminos, setErrorTerminos] = useState<string | undefined>();

  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: {
      nombre: nombreInicialPerfil(perfil?.nombre),
      telefono: mostrarCelular(perfil?.telefono ?? ''),
    },
  });

  const mutacion = useMutation({
    mutationFn: async (datos: Salida) => {
      // D-53, RN-CTA-A: PATCH /usuarios/yo no esta en la lista blanca de TERMINOS_PENDIENTES;
      // se aceptan los terminos vigentes primero y luego se guarda el perfil.
      if (requiereTerminos) {
        await aceptarTerminos(perfil?.versionTerminosVigente ?? VERSION_TERMINOS_VIGENTE);
      }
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
          <CampoTexto
            control={formulario.control}
            nombre="nombre"
            etiqueta={t.nombre}
            autoComplete="name"
            maxLength={NOMBRE_MAXIMO}
          />
          <CampoTexto
            control={formulario.control}
            nombre="telefono"
            etiqueta={t.telefono}
            type="tel"
            autoComplete="tel"
            limpiar={limpiarCelular}
            placeholder={t.ejemploTelefono}
          />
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
