// /iniciar-sesion (HU-AUT-02, AUT-02, D-40; nodo 67:172): con Google o con correo y contraseña en
// Firebase, y canje del ID token. Al entrar, la proteccion de rutas decide entre /completar-perfil,
// / y /sin-acceso.
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { esquemaCorreo } from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { MarcoAcceso } from '@/componentes/marco-acceso';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { entrarConCorreo, entrarConGoogle } from '@/firebase/acceso';
import { esCorreoNoVerificado, useAccesoFirebase } from '@/sesion/acceso-firebase';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { mensajeDeAcceso } from '@/textos/errores';
import { cn } from '@/utilidades/cn';

import { AccesoGoogle } from './acceso-google';

// Al entrar no se piden las reglas de la contraseña: solo que no este vacia.
const esquemaFormulario = z.object({
  correo: esquemaCorreo,
  clave: z.string().min(1, 'Escribe tu contraseña'),
});
type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const ENLACE = 'font-semibold text-texto-primario hover:underline';

export function IniciarSesion() {
  const acceso = useAccesoFirebase();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: { correo: '', clave: '' },
  });
  const t = textos.inicioSesion;
  const conError = acceso.isError && !esCorreoNoVerificado(acceso.error);

  return (
    <MarcoAcceso titulo={t.titulo} subtitulo={t.subtitulo} dividido>
      <Form {...formulario}>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={formulario.handleSubmit(({ correo, clave }) =>
            acceso.mutate(() => entrarConCorreo(correo, clave)),
          )}
        >
          {conError ? <AvisoError mensaje={mensajeDeAcceso(acceso.error)} /> : null}
          <AccesoGoogle
            texto={t.google}
            separador={t.separador}
            ocupado={acceso.isPending}
            alPulsar={() => acceso.mutate(entrarConGoogle)}
          />
          <CampoTexto
            control={formulario.control}
            nombre="correo"
            etiqueta={t.correo}
            type="email"
            autoComplete="email"
          />
          <CampoTexto
            control={formulario.control}
            nombre="clave"
            etiqueta={t.clave}
            type="password"
            autoComplete="current-password"
          />
          <Button type="submit" disabled={acceso.isPending} aria-busy={acceso.isPending}>
            {acceso.isPending ? t.entrando : t.entrar}
          </Button>
          <p className={cn(tipografia.textoChico, 'text-center')}>
            <Link to="/recuperar-clave" className={ENLACE}>
              {t.olvideClave}
            </Link>
          </p>
          <p className={cn(tipografia.textoChico, 'text-center text-texto-secundario')}>
            {t.sinCuenta}{' '}
            <Link to="/registro" className={ENLACE}>
              {t.crearCuenta}
            </Link>
          </p>
        </form>
      </Form>
    </MarcoAcceso>
  );
}
