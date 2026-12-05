// Ruta desconocida con sesión (panel-2.md): página 404 dentro del marco, con ícono y salida al Resumen.
import { Compass } from 'lucide-react';
import { useNavigate } from 'react-router';

import { EstadoVacio } from '@/componentes/estado-vacio';
import { textos } from '@/textos';

export function NoEncontrada() {
  const navegar = useNavigate();
  return (
    <EstadoVacio
      icono={Compass}
      texto={textos.noEncontrada.texto}
      textoAccion={textos.noEncontrada.accion}
      alAccion={() => void navegar('/resumen', { replace: true })}
    />
  );
}
