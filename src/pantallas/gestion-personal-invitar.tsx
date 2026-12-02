// /gestion/personal/invitar (ADM-04, HU-ADM-03, RN-ADM-D, D-15, D-45, nodo 18:1347): invita un
// barbero por correo con POST /barberias/:id/personal/invitaciones. La API responde igual exista o
// no la cuenta; el panel vuelve a Personal con un mensaje neutro.
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import type { z } from 'zod';

import { esquemaInvitacionPersonal } from '@/api/contrato';
import { clavePersonal, invitarPersonal } from '@/api/personal';
import { AvisoError } from '@/componentes/aviso-error';
import { CampoTexto } from '@/componentes/campo-texto';
import { Button } from '@/componentes/ui/button';
import { Form } from '@/componentes/ui/form';
import { EncabezadoServicios } from '@/pantallas/gestion-servicios';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { textos } from '@/textos';
import { erroresPorCampo, mensajeDeError } from '@/textos/errores';

const t = textos.invitarPersonal;

type Entrada = z.input<typeof esquemaInvitacionPersonal>;
type Salida = z.output<typeof esquemaInvitacionPersonal>;

export function GestionPersonalInvitar() {
  const { barberiaId } = useBarberiaActiva();
  const clienteConsultas = useQueryClient();
  const navegar = useNavigate();
  const formulario = useForm<Entrada, unknown, Salida>({
    resolver: zodResolver(esquemaInvitacionPersonal),
    defaultValues: { correo: '' },
  });

  const mutacion = useMutation({
    mutationFn: (datos: Salida) => invitarPersonal(barberiaId ?? '', datos),
    onSuccess: async ({ correo }) => {
      if (barberiaId) {
        await clienteConsultas.invalidateQueries({ queryKey: clavePersonal(barberiaId) });
      }
      await navegar('/gestion/personal', { state: { invitado: correo } });
    },
    onError: (error) => {
      const porCampo = erroresPorCampo(error);
      if (porCampo.correo) formulario.setError('correo', { message: porCampo.correo });
    },
  });

  return (
    <div className="grid gap-6">
      <EncabezadoServicios
        volverA="/gestion/personal"
        textoVolver={textos.personal.volver}
        titulo={t.titulo}
        subtitulo={t.subtitulo}
      />
      <div className="rounded-tarjeta border border-borde bg-superficie p-6">
        <Form {...formulario}>
          <form
            noValidate
            aria-label={t.titulo}
            className="grid gap-4"
            onSubmit={formulario.handleSubmit((datos) => mutacion.mutate(datos))}
          >
            {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
            <CampoTexto
              control={formulario.control}
              nombre="correo"
              etiqueta={t.correo}
              type="email"
              autoComplete="email"
              placeholder={t.ejemploCorreo}
              ayuda={t.ayudaCorreo}
            />
            <div>
              <Button
                type="submit"
                disabled={mutacion.isPending || barberiaId === null}
                aria-busy={mutacion.isPending}
              >
                {mutacion.isPending ? t.enviando : t.enviar}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </div>
  );
}
