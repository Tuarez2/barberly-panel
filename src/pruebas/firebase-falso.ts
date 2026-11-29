// Firebase falso para las pruebas (D-40): reemplaza firebase/app y firebase/auth en todas (ver
// configurar-pruebas.ts). Por defecto cualquier inicio (Google, correo o registro) entrega un usuario
// con el correo verificado; firebaseFalso cambia eso por prueba.
import { vi } from 'vitest';

export class ErrorFirebaseFalso extends Error {
  constructor(public code: string) {
    super(code);
    this.name = 'FirebaseError';
  }
}

export interface UsuarioFalso {
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  getIdToken: ReturnType<typeof vi.fn<(forzar?: boolean) => Promise<string>>>;
  reload: ReturnType<typeof vi.fn<() => Promise<void>>>;
}

// tokens: lo que devuelve getIdToken en cada llamada (el ultimo se repite).
export function crearUsuarioFalso({
  correo = 'ana@correo.com',
  tokens = ['id-token-firebase'],
}: { correo?: string; tokens?: string[] } = {}): UsuarioFalso {
  const cola = [...tokens];
  return {
    email: correo,
    emailVerified: true,
    displayName: null,
    getIdToken: vi.fn(async () => (cola.length > 1 ? cola.shift()! : cola[0]!)),
    reload: vi.fn(async () => undefined),
  };
}

const auth = { currentUser: null as UsuarioFalso | null, languageCode: null as string | null };

let alIniciar: () => Promise<UsuarioFalso> = async () => crearUsuarioFalso();
const fallos = new Map<string, string>();

async function iniciar() {
  const usuario = await alIniciar();
  auth.currentUser = usuario;
  return { user: usuario };
}

async function quizaFalla(funcion: string) {
  const codigo = fallos.get(funcion);
  if (codigo) throw new ErrorFirebaseFalso(codigo);
}

export const firebaseFalso = {
  auth,
  // El proximo inicio entrega este usuario.
  entregar(usuario: UsuarioFalso) {
    alIniciar = async () => usuario;
  },
  // Inicio, registro o envio que falla con este code de Firebase.
  fallar(
    funcion: 'iniciar' | 'updateProfile' | 'sendEmailVerification' | 'sendPasswordResetEmail',
    codigo: string,
  ) {
    if (funcion === 'iniciar') {
      alIniciar = async () => {
        throw new ErrorFirebaseFalso(codigo);
      };
    } else fallos.set(funcion, codigo);
  },
  reiniciar() {
    auth.currentUser = null;
    alIniciar = async () => crearUsuarioFalso();
    fallos.clear();
    for (const funcion of FUNCIONES) funcion.mockClear();
  },
};

// firebase/app
export const initializeApp = vi.fn(() => ({}));

// firebase/auth
export const inMemoryPersistence = { type: 'NONE' };
export const browserPopupRedirectResolver = {};
export const initializeAuth = vi.fn(() => auth);

export class GoogleAuthProvider {
  parametros: Record<string, string> = {};
  setCustomParameters(parametros: Record<string, string>) {
    this.parametros = parametros;
    return this;
  }
}

export const signInWithPopup = vi.fn((_auth: unknown, _proveedor: GoogleAuthProvider) => iniciar());
export const signInWithEmailAndPassword = vi.fn((_auth: unknown, _correo: string, _clave: string) =>
  iniciar(),
);
export const createUserWithEmailAndPassword = vi.fn(
  async (_auth: unknown, correo: string, _clave: string) => {
    const resultado = await iniciar();
    resultado.user.email = correo;
    resultado.user.emailVerified = false;
    return resultado;
  },
);
export const updateProfile = vi.fn(
  async (usuario: UsuarioFalso, { displayName }: { displayName: string }) => {
    await quizaFalla('updateProfile');
    usuario.displayName = displayName;
  },
);
export const sendEmailVerification = vi.fn(async (_usuario: UsuarioFalso) =>
  quizaFalla('sendEmailVerification'),
);
export const sendPasswordResetEmail = vi.fn(async (_auth: unknown, _correo: string) =>
  quizaFalla('sendPasswordResetEmail'),
);
export const signOut = vi.fn(async () => {
  auth.currentUser = null;
});

const FUNCIONES = [
  initializeApp,
  initializeAuth,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
];
