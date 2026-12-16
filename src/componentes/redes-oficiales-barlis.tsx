import { esquemaRedesSociales, REDES_SOCIALES } from '@/api/contrato';
import { iconosRedesSociales } from '@/componentes/iconos-redes-sociales';
import { redesOficialesBarlis } from '@/configuracion/redes-barlis';
import { textosRedesSociales as t } from '@/textos/redes-sociales';

export function RedesOficialesBarlis() {
  const validadas = esquemaRedesSociales.safeParse(redesOficialesBarlis);
  const redes = validadas.success ? validadas.data : {};
  const enlaces = REDES_SOCIALES.filter(({ id }) => redes[id]);
  if (enlaces.length === 0) return null;

  return (
    <nav aria-label={t.seguir} className="flex flex-wrap items-center gap-1.5">
      {enlaces.map((red) => {
        const Icono = iconosRedesSociales[red.id];
        return (
          <a
            key={red.id}
            aria-label={`Barlis en ${red.nombre}`}
            title={red.nombre}
            href={redes[red.id]}
            target="_blank"
            rel="noopener noreferrer"
            className="size-11 justify-center rounded-total border border-borde bg-superficie text-tinta hover:bg-fondo"
          >
            <Icono className="size-5" aria-hidden="true" strokeWidth={1.75} />
          </a>
        );
      })}
    </nav>
  );
}
