import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { claveBarberia } from '@/api/barberias';
import { pedir } from '@/api/cliente';
import {
  camposRedesSocialesVacios,
  esquemaRedesSociales,
  esquemaRespuestaMisRedes,
  type MisRedes,
} from '@/api/contrato';
import { AvisoError } from '@/componentes/aviso-error';
import { avisarExito } from '@/componentes/avisos';
import { CamposRedesSociales } from '@/componentes/campos-redes-sociales';
import { EstadoError } from '@/componentes/estado-error';
import { GuardadoFormulario } from '@/componentes/guardado-formulario';
import { Pagina } from '@/componentes/pagina';
import { Card, CardContent } from '@/componentes/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/componentes/ui/form';
import { Skeleton } from '@/componentes/ui/skeleton';
import { Switch } from '@/componentes/ui/switch';
import { useBarberiaActiva } from '@/sesion/barberia-activa';
import { mensajeDeError } from '@/textos/errores';
import { textosRedesSociales as t } from '@/textos/redes-sociales';

const esquemaFormulario = z.object({ redesSociales: esquemaRedesSociales, publicar: z.boolean() });
const rutaRedes = (barberiaId: string) => `/barberias/${encodeURIComponent(barberiaId)}/mis-redes`;
const claveMisRedes = (barberiaId: string, membresiaId: string) =>
  [...claveBarberia(barberiaId), 'mis-redes', membresiaId] as const;

export function EditarRedesPropietario() {
  const { barberiaId, membresia } = useBarberiaActiva();
  const membresiaId = membresia?.id ?? '';
  const consulta = useQuery({
    queryKey: claveMisRedes(barberiaId ?? '', membresiaId),
    enabled: Boolean(barberiaId && membresiaId),
    queryFn: async ({ signal }) =>
      esquemaRespuestaMisRedes.parse(
        await pedir(rutaRedes(barberiaId ?? ''), { autenticado: true, senal: signal }),
      ).datos,
  });

  return (
    <Pagina titulo={t.propietario}>
      {consulta.isError ? (
        <EstadoError
          mensaje={mensajeDeError(consulta.error)}
          textoReintentar={t.reintentar}
          alReintentar={() => void consulta.refetch()}
        />
      ) : consulta.data && barberiaId && membresiaId ? (
        <FormularioPropietario
          key={membresiaId}
          barberiaId={barberiaId}
          membresiaId={membresiaId}
          datos={consulta.data}
          nombreBarberia={membresia?.barberia.nombre ?? ''}
        />
      ) : (
        <div role="status" aria-label={t.cargando}>
          <Skeleton className="h-40 w-full" />
        </div>
      )}
    </Pagina>
  );
}

function FormularioPropietario({
  barberiaId,
  membresiaId,
  datos,
  nombreBarberia,
}: {
  barberiaId: string;
  membresiaId: string;
  datos: MisRedes;
  nombreBarberia: string;
}) {
  const cliente = useQueryClient();
  const formulario = useForm({
    resolver: zodResolver(esquemaFormulario),
    defaultValues: {
      redesSociales: { ...camposRedesSocialesVacios, ...datos.enlaces },
      publicar: datos.publicar,
    },
  });
  const mutacion = useMutation({
    mutationFn: async (entrada: z.output<typeof esquemaFormulario>) =>
      esquemaRespuestaMisRedes.parse(
        await pedir(rutaRedes(barberiaId), {
          metodo: 'PUT',
          autenticado: true,
          cuerpo: { enlaces: entrada.redesSociales, publicar: entrada.publicar },
        }),
      ).datos,
    onSuccess: (guardadas) => {
      formulario.reset({
        redesSociales: { ...camposRedesSocialesVacios, ...guardadas.enlaces },
        publicar: guardadas.publicar,
      });
      cliente.setQueryData(claveMisRedes(barberiaId, membresiaId), guardadas);
      void cliente.invalidateQueries({ queryKey: claveBarberia(barberiaId), exact: true });
      avisarExito(t.guardadas);
    },
  });
  const guardar = formulario.handleSubmit((entrada) => mutacion.mutate(entrada));

  return (
    <Card>
      <CardContent>
        <Form {...formulario}>
          <form noValidate className="grid gap-5" onSubmit={(event) => void guardar(event)}>
            <div>
              <p className="cuerpo-fuerte text-tinta">{nombreBarberia}</p>
              <p className="texto-chico text-texto-secundario">{t.descripcion}</p>
            </div>
            {mutacion.isError ? <AvisoError mensaje={mensajeDeError(mutacion.error)} /> : null}
            <CamposRedesSociales control={formulario.control} />
            <FormField
              control={formulario.control}
              name="publicar"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between gap-3 border-t border-borde pt-4">
                  <FormLabel>{t.mostrar}</FormLabel>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />
          </form>
        </Form>
        <GuardadoFormulario
          hayCambios={formulario.formState.isDirty}
          guardando={mutacion.isPending}
          alDescartar={() => formulario.reset()}
          alGuardar={() => void guardar()}
        />
      </CardContent>
    </Card>
  );
}
