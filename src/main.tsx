import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/600-italic.css';
import '@fontsource/fraunces/700.css';
import '@fontsource/fraunces/700-italic.css';
import '@/tema/estilos.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { Aplicacion } from '@/aplicacion';

const raiz = document.getElementById('raiz');
if (!raiz) throw new Error('Falta el elemento #raiz en index.html');

createRoot(raiz).render(
  <StrictMode>
    <Aplicacion />
  </StrictMode>,
);
