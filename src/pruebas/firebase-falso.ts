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
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string | null;
  providerData: { providerId: string }[];
  getIdToken: ReturnType<typeof vi.fn<(forzar?: boolean) => Promise<string>>>;
  reload: ReturnType<typeof vi.fn<() => Promise<void>>>;
}

// tokens: lo que devuelve getIdToken en cada llamada (el ultimo se repite).
export function crearUsuarioFalso({
  uid = 'uid-firebase-1',
  correo = 'ana@correo.com',
  tokens = ['id-token-firebase'],
  proveedores = ['password'],
  emailVerified = true,
}: {
  uid?: string;
  correo?: string;
  tokens?: string[];
  proveedores?: string[];
  emailVerified?: boolean;
} = {}): UsuarioFalso {
  const cola = [...tokens];
  return {
    uid,
    email: correo,
    emailVerified,
    displayName: null,
    providerData: proveedores.map((providerId) => ({ providerId })),
    getIdToken: vi.fn(async () => (cola.length > 1 ? cola.shift()! : cola[0]!)),
    reload: vi.fn(async () => undefined),
  };
}

const auth = { currentUser: null as UsuarioFalso | null, languageCode: null as string | null };

let alIniciar: () => Promise<UsuarioFalso> = async () => crearUsuarioFalso();
let personalizado = false;
const fallos = new Map<string, string>();

async function iniciar(proveedorPorDefecto: 'password' | 'google.com' = 'password') {
  const usuario = await alIniciar();
  if (!personalizado) usuario.providerData = [{ providerId: proveedorPorDefecto }];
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
    personalizado = true;
    alIniciar = async () => usuario;
  },
  // Inicio, registro o envio que falla con este code de Firebase.
  fallar(
    funcion:
      | 'iniciar'
      | 'updateProfile'
      | 'updatePassword'
      | 'deleteUser'
      | 'reauthenticateWithCredential'
      | 'sendEmailVerification'
      | 'sendPasswordResetEmail'
      | 'applyActionCode'
      | 'verifyPasswordResetCode'
      | 'confirmPasswordReset',
    codigo: string,
  ) {
    if (funcion === 'iniciar') {
      personalizado = false;
      alIniciar = async () => {
        throw new ErrorFirebaseFalso(codigo);
      };
    } else fallos.set(funcion, codigo);
  },
  reiniciar() {
    auth.currentUser = null;
    personalizado = false;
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

export const EmailAuthProvider = {
  credential: vi.fn((correo: string, clave: string) => ({ correo, clave })),
};

export const signInWithPopup = vi.fn((_auth: unknown, _proveedor: GoogleAuthProvider) =>
  iniciar('google.com'),
);
export const signInWithEmailAndPassword = vi.fn((_auth: unknown, _correo: string, _clave: string) =>
  iniciar('password'),
);
export const createUserWithEmailAndPassword = vi.fn(
  async (_auth: unknown, correo: string, _clave: string) => {
    const resultado = await iniciar('password');
    resultado.user.email = correo;
    resultado.user.emailVerified = false;
    return resultado;
  },
);
export const reauthenticateWithCredential = vi.fn(
  async (usuario: UsuarioFalso, _credencial: unknown) => {
    await quizaFalla('reauthenticateWithCredential');
    return { user: usuario };
  },
);
export const updatePassword = vi.fn(async (_usuario: UsuarioFalso, _claveNueva: string) =>
  quizaFalla('updatePassword'),
);
export const deleteUser = vi.fn(async (_usuario: UsuarioFalso) => {
  await quizaFalla('deleteUser');
  auth.currentUser = null;
});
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
export const applyActionCode = vi.fn(async (_auth: unknown, _codigo: string) =>
  quizaFalla('applyActionCode'),
);
export const verifyPasswordResetCode = vi.fn(async (_auth: unknown, _codigo: string) => {
  await quizaFalla('verifyPasswordResetCode');
  return 'ana@correo.com';
});
export const confirmPasswordReset = vi.fn(
  async (_auth: unknown, _codigo: string, _claveNueva: string) =>
    quizaFalla('confirmPasswordReset'),
);
export const signOut = vi.fn(async () => {
  auth.currentUser = null;
});

const FUNCIONES = [
  initializeApp,
  initializeAuth,
  EmailAuthProvider.credential,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  updatePassword,
  deleteUser,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  applyActionCode,
  verifyPasswordResetCode,
  confirmPasswordReset,
  signOut,
];
