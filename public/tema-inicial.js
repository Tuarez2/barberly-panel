// Se carga antes del bundle para que CSS resuelva el tema en el primer pintado.
(() => {
  try {
    const tema = localStorage.getItem('barberly.tema');
    if (tema === 'claro' || tema === 'oscuro') document.documentElement.dataset.tema = tema;
  } catch {
    // La hoja de estilos sigue el tema del sistema cuando el almacenamiento está bloqueado.
  }
})();
