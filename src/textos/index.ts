// Textos del panel (identidad-visual.md §7): tuteo, frases cortas y tono cercano.
export const textos = {
  marca: {
    etiqueta: 'Panel del propietario',
    nombre: 'Barberly',
  },
  inicioSesion: {
    titulo: 'Qué bueno verte',
    subtitulo: 'Entra para administrar tu barbería.',
    correo: 'Correo',
    clave: 'Contraseña',
    entrar: 'Iniciar sesión',
    entrando: 'Entrando…',
    sinCuenta: '¿No tienes cuenta?',
    crearCuenta: 'Crear cuenta',
  },
  registro: {
    titulo: 'Crea tu cuenta',
    subtitulo: 'Después registras tu barbería y empiezas a recibir reservas.',
    nombre: 'Nombre',
    correo: 'Correo',
    telefono: 'Teléfono',
    ejemploTelefono: '0991234567',
    clave: 'Contraseña',
    ayudaClave: 'Mínimo 8 caracteres, con al menos una letra y un número.',
    crear: 'Crear cuenta',
    creando: 'Creando tu cuenta…',
    conCuenta: '¿Ya tienes cuenta?',
    iniciarSesion: 'Iniciar sesión',
  },
  sinAcceso: {
    titulo: 'Este panel es para propietarios',
    mensaje:
      'Tu cuenta no administra ninguna barbería. Si eres cliente o barbero, usa la app de Barberly en tu teléfono.',
  },
  inicio: {
    saludo: (nombre: string) => `Hola, ${nombre}`,
    mensaje: 'Pronto verás aquí tu agenda, tus servicios y tu equipo.',
  },
  carga: 'Preparando tu panel',
  error: {
    titulo: 'No pudimos abrir tu panel',
    reintentar: 'Reintentar',
  },
  cerrarSesion: 'Cerrar sesión',
  cerrandoSesion: 'Cerrando sesión…',
} as const;
