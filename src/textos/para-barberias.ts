export const textosParaBarberias = {
  tituloPagina: 'Barlis · Reservas y agenda para barberías',
  descripcion:
    'Recibe reservas, envía recordatorios y organiza la agenda de tu equipo. Prueba Barlis para tu barbería.',
  saltar: 'Ir al contenido',
  navegacion: 'Conoce Barlis',
  demo: 'Demo',
  sistema: 'El sistema',
  planes: 'Planes',
  entrar: 'Entrar al panel',
  empezar: 'Empezar prueba Pro',
  verDemo: 'Ver demo',
  portada: {
    titulo: 'Menos citas olvidadas. Una agenda más ordenada.',
    descripcion:
      'Tus clientes reservan y reciben recordatorios. Tu equipo sabe a quién atiende y tú ves cómo va el negocio.',
    sinTarjeta: 'Prueba Pro sin tarjeta para nuevas barberías.',
  },
  demostracion: {
    titulo: 'Sigue una cita de principio a fin.',
    descripcion:
      'Elige un servicio y una hora. Mira cómo la reserva llega a la agenda del barbero.',
    etiqueta: 'Demo con datos ficticios',
    reserva: 'Reserva del cliente',
    agenda: 'Agenda del barbero',
    barberia: 'Barbería de ejemplo',
    barbero: 'Nicolás',
    cliente: 'Cliente de ejemplo',
    hoy: 'Agenda del día',
    servicio: 'Servicio',
    hora: 'Hora disponible',
    confirmar: 'Confirmar cita de ejemplo',
    confirmada: 'Cita confirmada',
    reservada: 'Reservada',
    repetir: 'Probar otra reserva',
    pendiente: 'Aquí aparecerá la reserva de ejemplo.',
    actualizada: (hora: string) => `La cita de ejemplo de las ${hora} ya está en la agenda.`,
    servicios: [
      { nombre: 'Fade clásico', duracion: '30 min', precio: '$12' },
      { nombre: 'Corte y barba', duracion: '45 min', precio: '$18' },
    ],
    horarios: ['11:00', '11:45', '12:30'],
    otrasCitas: [
      { hora: '10:00', servicio: 'Perfilado de barba', estado: 'Completada' },
      { hora: '13:15', servicio: 'Corte clásico', estado: 'Programada' },
    ],
  },
  producto: {
    titulo: 'Una agenda. Tres formas de usarla.',
    vistas: [
      {
        id: 'cliente',
        nombre: 'Cliente',
        titulo: 'Reserva cuando te quede bien.',
        descripcion:
          'Tus clientes ven horarios disponibles y eligen su servicio y barbero desde la app.',
        puntos: [
          'Explorar barberías, reseñas y portafolios de cortes.',
          'Reservar, cambiar la hora y recibir recordatorios.',
          'Encontrar ideas con el asesor de estilo y probar un corte con IA.',
        ],
        imagen: 'reserva.webp',
        imagenAlternativa: 'Selección de servicios con precios y duración en la app de Barlis',
        ancho: 405,
        alto: 855,
      },
      {
        id: 'barbero',
        nombre: 'Barbero',
        titulo: 'Tu jornada, a la vista.',
        descripcion: 'Cada barbero lleva su propia agenda en la app y sabe qué viene después.',
        puntos: [
          'Consultar las citas de hoy y de la semana.',
          'Registrar citas, bloquear horarios y tomar pausas.',
          'Cerrar una cita, registrar el pago y publicar sus trabajos.',
        ],
        imagen: 'agenda.webp',
        imagenAlternativa: 'Vista semanal de citas y ocupación en la app del barbero',
        ancho: 405,
        alto: 855,
      },
      {
        id: 'propietario',
        nombre: 'Propietario',
        titulo: 'Controla el negocio desde tu panel.',
        descripcion:
          'Configura la barbería y reúne en un lugar las reservas, el equipo y los cobros.',
        puntos: [
          'Administrar servicios, precios, horarios y equipo.',
          'Compartir tu barbería por QR y gestionar anticipos y devoluciones.',
          'Consultar ingresos y citas, con reportes avanzados en Pro.',
        ],
        imagen: 'panel.webp',
        imagenAlternativa: 'Catálogo de servicios con precios, duración y estilos en el panel web',
        ancho: 1098,
        alto: 452,
      },
    ],
  },
  comparacion: {
    titulo: 'El plan que encaja con tu equipo.',
    descripcion: 'Al registrar una barbería, empiezas con una prueba Pro sin tarjeta.',
    basico: 'Básico',
    pro: 'Pro',
    resumenBasico: 'Para recibir reservas y ordenar el día a día del local.',
    resumenPro: 'Para equipos que necesitan más capacidad y datos para decidir.',
    limites: { basico: 'Hasta 3 barberos activos', pro: 'Hasta 10 barberos activos' },
    incluyeBasico: 'Todo lo de Básico, más:',
    precio: 'Planes mensuales. La contratación se gestiona desde el panel.',
  },
  preguntas: {
    titulo: 'Antes de empezar.',
    elementos: [
      {
        pregunta: '¿Qué necesito para registrar mi barbería?',
        respuesta:
          'Crea tu cuenta, registra tu negocio y configura tu equipo, tus servicios y tus horarios desde el panel.',
      },
      {
        pregunta: '¿Qué pasa cuando termina la prueba?',
        respuesta:
          'Puedes gestionar la activación de Básico o Pro desde Suscripción en el panel. La prueba comienza sin tarjeta.',
      },
      {
        pregunta: '¿Cómo encuentran mi barbería los clientes?',
        respuesta:
          'Una vez publicada, aparece en la app de Barlis. También puedes compartir su enlace o imprimir el código QR desde el panel.',
      },
    ],
  },
  cierre: {
    titulo: 'Pon tus próximas citas en Barlis.',
    descripcion: 'Crea tu cuenta y configura tu barbería.',
    terminos: 'Términos de uso',
    privacidad: 'Privacidad',
  },
} as const;
