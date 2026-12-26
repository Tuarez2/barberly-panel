// Se carga antes del bundle para resolver tema y menú plegado antes del primer pintado (D-155).
(() => {
  try {
    const tema = localStorage.getItem('barberly.tema');
    if (tema === 'claro' || tema === 'oscuro') document.documentElement.dataset.tema = tema;
  } catch {
    // La hoja de estilos sigue el tema del sistema cuando el almacenamiento está bloqueado.
  }
  try {
    if (localStorage.getItem('barberly.menu.plegado') === 'plegado') {
      document.documentElement.dataset.menuPlegado = '1';
    }
  } catch {
    // Si falla la lectura del menú, abre desplegado sin afectar el tema ya aplicado.
  }
})();
