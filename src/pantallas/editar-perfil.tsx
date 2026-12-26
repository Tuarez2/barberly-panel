// /perfil (AUT-05, D-56; nodo 11:667): foto de perfil privada, nombre y telefono con las reglas
// del registro, correo en solo lectura, cambio de contraseña en Firebase (para cuentas de correo) y
// eliminación de cuenta con reautenticación.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { ImageUp, Share2, Trash2, User } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { z } from 'zod';

import { ErrorApi, urlArchivo } from '@/api/cliente';
import {
  esquemaNombre,
  limpiarCelular,
  mostrarCelular,
  NOMBRE_MAXIMO,
  type PerfilUsuario,
} from '@/api/contrato';
import { editarPerfil, fotoPerfilValida, quitarFotoPerfil, subirFotoPerfil } from '@/api/usuarios';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { CampoTexto } from '@/componentes/campo-texto';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/componentes/ui/alert-dialog';
import { Button } from '@/componentes/ui/button';
import { Card, CardContent } from '@/componentes/ui/card';
import { Form } from '@/componentes/ui/form';
import { Input } from '@/componentes/ui/input';
import { almacenSesion } from '@/sesion/almacen-sesion';
import { useSesion } from '@/sesion/proveedor-sesion';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';
import { textosRedesSociales } from '@/textos/redes-sociales';
import { cn } from '@/utilidades/cn';

import { SeccionCambiarClave } from './editar-perfil-clave';
import { SeccionEliminarCuenta } from './editar-perfil-eliminar';
import { SeccionSesionesAbiertas } from './editar-perfil-sesiones';
import { esquemaCelular } from '@/utilidades/telefono';

// D-139: el celular se escribe como 09XXXXXXXX; la API valida lo demas.
const esquemaFormulario = z.object({
  nombre: esquemaNombre,
  telefono: esquemaCelular(textos.errorCelular),
});

type Entrada = z.input<typeof esquemaFormulario>;
type Salida = z.output<typeof esquemaFormulario>;

const CAMPOS = ['nombre', 'telefono'] as const;
const ID_FORMULARIO = 'formulario-perfil';
const t = textos.editarPerfil;

function mensajeFoto(error: unknown): string {
  return error instanceof ErrorApi && error.codigo === 'DATOS_INVALIDOS'
    ? t.fotoInvalida
    : mensajeDeError(error);
}

function SeccionFotoPerfil({
  perfil,
  recargarPerfil,
}: {
  perfil: PerfilUsuario;
  recargarPerfil: () => Promise<PerfilUsuario>;
}) {
  const entradaRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);

  const subida = useMutation({
    mutationFn: subirFotoPerfil,
    onSuccess: async () => {
      avisarExito(t.fotoSubida);
      await recargarPerfil().catch(() => undefined);
    },
    onError: (falla) => setError(mensajeFoto(falla)),
  });

  const quitada = useMutation({
    mutationFn: quitarFotoPerfil,
    onSuccess: async () => {
      avisarExito(t.fotoQuitada);
      await recargarPerfil().catch(() => undefined);
    },
    onError: (falla) => setError(mensajeDeError(falla)),
  });

  const ocupada = subida.isPending || quitada.isPending;

  function elegir(archivo: File | undefined) {
    if (!archivo) return;
    if (!fotoPerfilValida(archivo)) {
      setError(t.fotoInvalida);
      return;
    }
    setError(null);
    subida.mutate(archivo);
  }

  return (
    <Card>
      <CardContent className="grid gap-4">
        <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.foto}</h2>
        <div className="flex flex-wrap items-center gap-4">
          {perfil.urlFoto ? (
            <img
              src={urlArchivo(perfil.urlFoto)}
              alt={t.altFoto(perfil.nombre)}
              className="size-20 rounded-full border border-borde object-cover"
            />
          ) : (
            <div
              role="img"
              aria-label={t.sinFoto}
              className="flex size-20 items-center justify-center rounded-full border border-dashed border-borde bg-fondo text-texto-secundario"
            >
              <User aria-hidden="true" strokeWidth={1.75} className="size-8" />
            </div>
          )}

          <div className="grid gap-2">
            <input
              ref={entradaRef}
              type="file"
              accept="image/jpeg,image/png"
              aria-label={t.elegirFoto}
              className="hidden"
              onChange={(evento) => {
                elegir(evento.target.files?.[0]);
                evento.target.value = '';
              }}
            />
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={ocupada}
                aria-busy={subida.isPending}
                onClick={() => entradaRef.current?.click()}
              >
                <ImageUp aria-hidden="true" strokeWidth={1.75} />
                {subida.isPending ? t.subiendoFoto : perfil.urlFoto ? t.cambiarFoto : t.subirFoto}
              </Button>
              {perfil.urlFoto ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={ocupada}
                  aria-busy={quitada.isPending}
                  onClick={() => setConfirmarQuitar(true)}
                >
                  <Trash2 aria-hidden="true" strokeWidth={1.75} />
                  {quitada.isPending ? t.quitandoFoto : t.quitarFoto}
                </Button>
              ) : null}
            </div>
            <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>{t.ayudaFoto}</p>
          </div>
        </div>

        {error ? <AvisoError mensaje={error} /> : null}

        <AlertDialog open={confirmarQuitar} onOpenChange={setConfirmarQuitar}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t.quitarFotoTitulo}</AlertDialogTitle>
              <AlertDialogDescription>{t.quitarFotoDescripcion}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{textos.guardado.cancelar}</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  setError(null);
                  quitada.mutate();
                }}
              >
                {t.quitarFoto}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

export function EditarPerfil() {
  const { perfil, recargarPerfil } = useSesion();
  const idCorreo = useId();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: {
      nombre: perfil?.nombre ?? '',
      telefono: mostrarCelular(perfil?.telefono ?? ''),
    },
  });

  const mutacion = useMutation({
    mutationFn: editarPerfil,
    onSuccess: async (usuario) => {
      formulario.reset({
        nombre: usuario.nombre,
        telefono: mostrarCelular(usuario.telefono ?? ''),
      });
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

  const hayCambios = formulario.formState.isDirty;
  const guardar = formulario.handleSubmit((datos) => mutacion.mutate(datos));
  const metodoAcceso = perfil ? almacenSesion.metodoAcceso(perfil.id) : null;

  return (
    <Pagina titulo={t.titulo}>
      {perfil ? <SeccionFotoPerfil perfil={perfil} recargarPerfil={recargarPerfil} /> : null}

      <Card>
        <CardContent className="grid gap-4">
          <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{t.datosTitulo}</h2>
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
                maxLength={NOMBRE_MAXIMO}
              />
              <CampoTexto
                control={formulario.control}
                nombre="telefono"
                etiqueta={t.telefono}
                type="tel"
                autoComplete="tel"
                limpiar={limpiarCelular}
              />
              <div className="grid gap-1.5 lg:col-span-2">
                <label htmlFor={idCorreo} className={cn(tipografia.cuerpoFuerte, 'text-tinta')}>
                  {t.correo}
                </label>
                <Input
                  id={idCorreo}
                  type="email"
                  readOnly
                  value={perfil?.correo ?? ''}
                  className="bg-fondo text-texto-secundario"
                />
                <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
                  {t.ayudaCorreo}
                </p>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="subtitulo text-tinta">{textosRedesSociales.propietario}</h2>
            <p className="texto-chico text-texto-secundario">{textosRedesSociales.descripcion}</p>
          </div>
          <Button asChild variant="outline">
            <Link to="/perfil/redes">
              <Share2 aria-hidden="true" />
              {textosRedesSociales.titulo}
            </Link>
          </Button>
        </CardContent>
      </Card>

      {perfil && metodoAcceso !== 'google' ? (
        <SeccionCambiarClave correo={perfil.correo} metodoAcceso={metodoAcceso} />
      ) : null}

      {perfil ? (
        <SeccionSesionesAbiertas correo={perfil.correo} metodoAcceso={metodoAcceso} />
      ) : null}

      {perfil ? <SeccionEliminarCuenta correo={perfil.correo} metodoAcceso={metodoAcceso} /> : null}

      <GuardadoFormulario
        hayCambios={hayCambios}
        guardando={mutacion.isPending}
        alDescartar={() => formulario.reset()}
        alGuardar={() => void guardar()}
      />
    </Pagina>
  );
}
