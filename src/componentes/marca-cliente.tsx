// Chip pequeño de marca del cliente en la agenda y ficha del panel (E4D.G, T10.31, D-82).
// Usa exclusivamente variantes semánticas de Badge; "Ausencias" usa tono aviso, nunca rojo primario.
import type { MarcaCliente } from '@/api/contrato';
import { Badge } from '@/componentes/ui/badge';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

type VarianteBadge = 'aviso' | 'neutra' | 'acento' | 'exito';

const VARIANTE_POR_MARCA: Record<MarcaCliente, VarianteBadge> = {
  AUSENCIAS: 'aviso',
  VOLVIO: 'neutra',
  PRIMERA_VISITA: 'acento',
  FRECUENTE: 'exito',
};

interface Props {
  marca: MarcaCliente | null | undefined;
  compacta?: boolean;
  className?: string;
}

export function MarcaClienteInsignia({ marca, compacta = false, className }: Props) {
  if (!marca) return null;
  const etiqueta = textos.agenda.marcasCliente[marca];
  const variante = VARIANTE_POR_MARCA[marca];

  return (
    <Badge
      variant={variante}
      data-testid={`marca-cliente-${marca.toLowerCase()}`}
      className={cn(compacta ? 'px-2 py-0 text-xs' : undefined, className)}
    >
      {etiqueta}
    </Badge>
  );
}
