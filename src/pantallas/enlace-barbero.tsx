// /b/:barberiaId/barbero/:perfilId (E4D.AA, T10.114, D-109, D-82): página pública del enlace o QR
// de un barbero. NO llama a la API ni muestra datos de la barbería o del barbero, aunque el
// navegador conserve una sesión del panel: solo valida los dos UUID y arma el enlace profundo
// barlis://barberias/:barberiaId/barberos/:perfilId.
import { useParams } from 'react-router';

import { PaginaEnlace } from '@/pantallas/enlace-barberia';
import { textos } from '@/textos';
import { uuidValido } from '@/utilidades/enlace-qr';

const t = textos.paginaQrBarbero;

export function EnlaceBarbero() {
  const { barberiaId, perfilId } = useParams<{ barberiaId: string; perfilId: string }>();
  const barberia = uuidValido(barberiaId);
  const perfil = uuidValido(perfilId);

  return (
    <PaginaEnlace
      enlaceApp={barberia && perfil ? `barlis://barberias/${barberia}/barberos/${perfil}` : null}
      descripcion={t.descripcion}
      ayuda={t.ayuda}
      invalidoDescripcion={t.enlaceInvalidoDescripcion}
    />
  );
}
