// /registro (HU-AUT-01, AUT-01, D-40; nodo 67:286, con errores 67:324): crea la cuenta en Firebase
// (o entra con Google) y canjea el ID token. Con correo y contraseña el correo nace sin verificar: la
// API responde CORREO_NO_VERIFICADO y se pasa a "Verifica tu correo". El telefono se pide despues, en
// "Completa tu perfil".
import { Lock, Mail, User } from 'lucide-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { esquemaCorreo, esquemaNombre, NOMBRE_MAXIMO } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { CasillaTerminos } from '@/componentes/casilla-terminos';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { crearCuenta, entrarConGoogle } from '@/firebase/acceso';
import { useAccesoFirebase } from '@/sesion/acceso-firebase';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeAcceso } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

import { AccesoGoogle } from './acceso-google';

// §11.4, D-53: la contraseña la guarda Firebase y los terminos son obligatorios antes de registrar.
const esquemaFormulario = z.object({
  nombre: esquemaNombre,
  correo: esquemaCorreo,
  clave: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .max(72, 'La contraseña debe tener como máximo 72 caracteres')
    .regex(/\p{L}/u, 'La contraseña debe tener al menos una letra')
    .regex(/\d/, 'La contraseña debe tener al menos un número'),
  aceptarTerminos: z.boolean().refine((valor) => valor, textos.terminos.obligatorio),
});
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

export function Registro() {
  const acceso = useAccesoFirebase();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { nombre: '', correo: '', clave: '', aceptarTerminos: false },
  });
  const t = textos.registro;

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo} contexto={textos.marca.accesoPanel}>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit(({ nombre, correo, clave }) =>
            acceso.entrarConCorreo({
              iniciar: () => crearCuenta(nombre, correo, clave),
              aceptarTerminos: true,
            }),
          )}
        >
          {acceso.errorVisible ? (
            <AvisoError mensaje={mensajeDeAcceso(acceso.errorVisible)} />
          ) : null}
          <AccesoGoogle
            texto={t.google}
            separador={t.separador}
            ocupado={acceso.googleOcupado || acceso.correoPendiente}
            alPulsar={() => acceso.entrarConGoogle(entrarConGoogle)}
          />
          <CampoTexto
            control={formulario.control}
            nombre="nombre"
            etiqueta={t.nombre}
            icono={User}
            autoComplete="name"
            maxLength={NOMBRE_MAXIMO}
          />
          <CampoTexto
            control={formulario.control}
            nombre="correo"
            etiqueta={t.correo}
            type="email"
            icono={Mail}
            autoComplete="email"
          />
          <CampoTexto
            control={formulario.control}
            nombre="clave"
            etiqueta={t.clave}
            ayuda={t.ayudaClave}
            type="password"
            icono={Lock}
            autoComplete="new-password"
          />
          <Controller
            control={formulario.control}
            name="aceptarTerminos"
            render={({ field, fieldState }) => (
              <CasillaTerminos
                marcado={field.value}
                alCambiar={field.onChange}
                error={fieldState.error?.message}
                deshabilitado={acceso.correoPendiente}
              />
            )}
          />
          <Button
            type="submit"
            disabled={acceso.correoPendiente}
            aria-busy={acceso.correoPendiente}
          >
            {acceso.correoPendiente ? t.creando : t.crear}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {t.conCuenta}{' '}
            <Link
              to="/iniciar-sesion"
              className="font-semibold text-tinta underline underline-offset-4"
            >
              {t.iniciarSesion}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
