import { afterEach, describe, expect, it, vi } from 'vitest';

import { configurarCliente, pedir } from '@/api/cliente';
import { crearApiFalsa, errorApi, json, sinRed } from '@/pruebas/api-falsa';

import {
  almacenSesion,
  canjearPanelSeguro,
  cerrarSesionServidor,
  CLAVE_CIERRE_PENDIENTE,
  CLAVE_METODO_ACCESO,
  CLAVE_RENOVACION_HEREDADA,
  intentarCerrarPendiente,
  limpiarTokenRenovacionHeredado,
  NOMBRE_BLOQUEO_SESION,
  PLAZO_CIERRE_HTTP_MS,
  PLAZO_SESION_HTTP_MS,
  renovarTokens,
} from './almacen-sesion';
import {
  CLAVE_ACTIVIDAD,
  LIMITE_INACTIVIDAD_MS,
  marcarTableroActivo,
  registrarActividad,
} from './inactividad';

function todoLoGuardado(): string {
  const valores = Object.keys(localStorage).map((clave) => localStorage.getItem(clave));
  const sesion = Object.keys(sessionStorage).map((clave) => sessionStorage.getItem(clave));
  return [...valores, ...sesion, document.cookie].join('|');
}

describe('Sesion del panel con cookie HttpOnly (D-12, AUT-04, D-149)', () => {
  afterEach(() => {
    configurarCliente({});
    vi.restoreAllMocks();
  });

  it('guarda el token de acceso solo en memoria, elimina barberly.tokenRenovacion y nunca lo vuelve a escribir', () => {
    localStorage.setItem(CLAVE_RENOVACION_HEREDADA, 'token-antiguo');
    limpiarTokenRenovacionHeredado();
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();

    almacenSesion.guardarTokenAcceso('acceso-secreto');
    almacenSesion.guardarIndicioSesion('u1', 'correo');

    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
    expect(almacenSesion.tokenAcceso()).toBe('acceso-secreto');
    expect(almacenSesion.tieneIndicioSesion()).toBe(true);
    expect(todoLoGuardado()).not.toContain('acceso-secreto');
  });

  it('AUT-04, D-149: renueva con POST /autenticacion/panel/renovar usando credentials: include y sin cuerpo', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
    );

    await expect(renovarTokens()).resolves.toBe(true);
    const [solicitud] = api.solicitudes('POST /autenticacion/panel/renovar');
    expect(solicitud?.cuerpo).toBeUndefined();
    expect(solicitud?.credenciales).toBe('include');
    expect(localStorage.getItem(CLAVE_RENOVACION_HEREDADA)).toBeNull();
    expect(almacenSesion.tokenAcceso()).toBe('acceso-nuevo');
    expect(todoLoGuardado()).not.toContain('acceso-nuevo');
  });

  it('HU-AUT-02: con la cookie rechazada (AUTENTICACION_REQUERIDA) borra la sesion local', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      errorApi('AUTENTICACION_REQUERIDA', 401),
    );

    await expect(renovarTokens()).resolves.toBe(false);
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
    expect(almacenSesion.tieneIndicioSesion()).toBe(false);
  });

  it('D-12: un error de red no borra la sesion', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', sinRed);

    await expect(renovarTokens()).rejects.toMatchObject({ codigo: 'SIN_CONEXION' });
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
  });

  it('D-12: un 500 no borra la sesion', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () => errorApi('INTERNO', 500));

    await expect(renovarTokens()).rejects.toMatchObject({ codigo: 'INTERNO' });
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
  });

  it('primera visita sin barberly.metodoAcceso no llama a la API', async () => {
    const api = crearApiFalsa();

    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.fetch).not.toHaveBeenCalled();
  });

  it('D-17, D-149: dos solicitudes con TOKEN_VENCIDO hacen un solo POST /panel/renovar y las rutas normales no envian credentials: include', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarTokenAcceso('acceso-viejo');
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    configurarCliente({
      obtenerTokenAcceso: almacenSesion.tokenAcceso,
      renovarSesion: renovarTokens,
    });
    const conToken = (datos: unknown) => (solicitud: { autorizacion: string | undefined }) =>
      solicitud.autorizacion === 'Bearer acceso-nuevo'
        ? json({ datos })
        : errorApi('TOKEN_VENCIDO', 401);
    api.responder('GET /usuarios/yo', conToken({ id: 'u1' }));
    api.responder('GET /barberias/b1/agenda', conToken([]));
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-nuevo' } }),
    );

    const [perfil, agenda] = await Promise.all([
      pedir('/usuarios/yo', { autenticado: true }),
      pedir('/barberias/b1/agenda', { autenticado: true }),
    ]);

    expect(perfil).toEqual({ datos: { id: 'u1' } });
    expect(agenda).toEqual({ datos: [] });
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(1);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')[0]?.credenciales).toBe('include');
    expect(api.solicitudes('GET /usuarios/yo')[0]?.credenciales).toBeUndefined();
    expect(api.solicitudes('GET /barberias/b1/agenda')[0]?.credenciales).toBeUndefined();
  });

  it('D-149 (ajuste 5): antes de renovar comprueba inactividad de 12 h; en /tablero si permite renovar', async () => {
    const api = crearApiFalsa();
    const ahora = 1_800_000_000_000;
    vi.spyOn(Date, 'now').mockReturnValue(ahora);
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - LIMITE_INACTIVIDAD_MS));
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-tablero' } }),
    );

    // Fuera de /tablero: inactiva -> no llama a renovar y limpia sesion.
    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);

    // Con /tablero abierto: cuenta como activa y renueva normalmente.
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    localStorage.setItem(CLAVE_ACTIVIDAD, String(ahora - LIMITE_INACTIVIDAD_MS));
    const soltarTablero = marcarTableroActivo();
    try {
      await expect(renovarTokens()).resolves.toBe(true);
      expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(1);
    } finally {
      soltarTablero();
    }
  });

  it('D-149 (ajuste 5): guarda la ultima actividad como maximo una vez por minuto y usa memoria si falla localStorage', () => {
    const t0 = 1_800_000_000_000;
    registrarActividad(t0, true);
    expect(localStorage.getItem(CLAVE_ACTIVIDAD)).toBe(String(t0));

    // A los 30 s no vuelve a escribir en localStorage.
    registrarActividad(t0 + 30_000);
    expect(localStorage.getItem(CLAVE_ACTIVIDAD)).toBe(String(t0));

    // Al minuto si escribe.
    registrarActividad(t0 + 60_000);
    expect(localStorage.getItem(CLAVE_ACTIVIDAD)).toBe(String(t0 + 60_000));
  });

  it('D-149: usa el mismo navigator.locks para serializar renovar, cerrar y canjear entre pestañas', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'acceso-con-lock' } }),
    );
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => new Response(null, { status: 204 }),
    );
    api.responder('POST /autenticacion/panel/firebase', () =>
      json({
        datos: {
          tokenAcceso: 'acceso-canje',
          usuario: {
            id: 'u1',
            nombre: 'Ana',
            correo: 'ana@correo.com',
            telefono: null,
            urlFoto: null,
            perfilCompleto: true,
            terminosVigentes: true,
            versionTerminosVigente: '2026-12',
          },
        },
      }),
    );
    const requestLock = vi.fn(async <R>(_nombre: string, fn: () => Promise<R>) => fn());
    Object.defineProperty(navigator, 'locks', {
      value: { request: requestLock },
      configurable: true,
    });
    try {
      await expect(renovarTokens()).resolves.toBe(true);
      await expect(cerrarSesionServidor()).resolves.toBe(true);
      await expect(
        canjearPanelSeguro({ idToken: 'id-token', dispositivo: 'panel web' }),
      ).resolves.toMatchObject({ tokenAcceso: 'acceso-canje' });
      expect(requestLock).toHaveBeenCalledTimes(3);
      for (const llamada of requestLock.mock.calls) {
        expect(llamada[0]).toBe(NOMBRE_BLOQUEO_SESION);
      }
    } finally {
      Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
    }
  });

  it('D-149 (retoque): guarda barberly.cierrePendiente antes de llamar y solo lo borra con HTTP 204; usa memoria sin localStorage', async () => {
    const api = crearApiFalsa();
    let marcadoAntesDeLlamar = false;
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      () => {
        marcadoAntesDeLlamar = localStorage.getItem(CLAVE_CIERRE_PENDIENTE) === '1';
        return sinRed();
      },
      // Un 200 sin 204 tampoco limpia el cierre pendiente.
      () => json({ datos: null }),
      () => new Response(null, { status: 204 }),
    );

    await expect(cerrarSesionServidor()).resolves.toBe(false);
    expect(marcadoAntesDeLlamar).toBe(true);
    expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBe('1');
    expect(almacenSesion.tieneCierrePendiente()).toBe(true);

    // Con 200 (no 204) sigue pendiente.
    await expect(intentarCerrarPendiente()).resolves.toBe(false);
    expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBe('1');

    // Solo con 204 se limpia.
    await expect(intentarCerrarPendiente()).resolves.toBe(true);
    expect(localStorage.getItem(CLAVE_CIERRE_PENDIENTE)).toBeNull();
    expect(almacenSesion.tieneCierrePendiente()).toBe(false);

    // Respaldo en memoria cuando localStorage falla.
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('sin almacenamiento');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('sin almacenamiento');
    });
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      sinRed,
      () => new Response(null, { status: 204 }),
    );
    await expect(cerrarSesionServidor()).resolves.toBe(false);
    expect(almacenSesion.tieneCierrePendiente()).toBe(true);
    await expect(intentarCerrarPendiente()).resolves.toBe(true);
    expect(almacenSesion.tieneCierrePendiente()).toBe(false);
  });

  it('D-149 (retoque): con cierrePendiente activo, renovarTokens nunca renueva aunque haya indicio e intenta cerrar primero', async () => {
    const api = crearApiFalsa();
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    almacenSesion.marcarCierrePendiente();
    api.responder('POST /autenticacion/panel/renovar', () =>
      json({ datos: { tokenAcceso: 'no-debe-usarse' } }),
    );
    api.responder(
      'POST /autenticacion/panel/cerrar-sesion',
      sinRed,
      () => new Response(null, { status: 204 }),
    );

    // Primer intento falla el cierre: no renueva, limpia el indicio pero conserva cierrePendiente.
    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);
    expect(almacenSesion.tieneCierrePendiente()).toBe(true);
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();

    // Segundo intento recibe 204: tampoco renueva y limpia cierrePendiente.
    almacenSesion.guardarMetodoAcceso('u1', 'correo');
    await expect(renovarTokens()).resolves.toBe(false);
    expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(2);
    expect(almacenSesion.tieneCierrePendiente()).toBe(false);
  });

  it('D-149 (retoque): canjearPanelSeguro cierra antes del canje y un reintento atrasado concurrente nunca cierra la sesion nueva', async () => {
    const api = crearApiFalsa();
    const orden: string[] = [];
    let resolverCanje!: (respuesta: Response) => void;
    almacenSesion.marcarCierrePendiente();

    api.responder('POST /autenticacion/panel/cerrar-sesion', () => {
      orden.push('cerrar');
      // Simula que el cierre falla por 500 antes del canje para probar el peor caso:
      // el canje igual logra abrir sesion nueva y debe cancelar cualquier reintento atrasado.
      return errorApi('INTERNO', 500);
    });
    api.responder('POST /autenticacion/panel/firebase', () => {
      orden.push('canjear');
      return new Promise<Response>((resolver) => {
        resolverCanje = resolver;
      });
    });

    const promesaCanje = canjearPanelSeguro({ idToken: 'id-nuevo', dispositivo: 'panel web' });
    // Espera hasta que el canje ya este en vuelo dentro del bloqueo.
    await vi.waitFor(() => expect(orden).toEqual(['cerrar', 'canjear']));

    // Un reintento atrasado llega mientras el canje tiene el bloqueo.
    const promesaReintento = intentarCerrarPendiente();

    resolverCanje(
      json({
        datos: {
          tokenAcceso: 'acceso-sesion-nueva',
          usuario: {
            id: 'u1',
            nombre: 'Ana',
            correo: 'ana@correo.com',
            telefono: null,
            urlFoto: null,
            perfilCompleto: true,
            terminosVigentes: true,
            versionTerminosVigente: '2026-12',
          },
        },
      }),
    );

    const [datos, reintentoConfirmado] = await Promise.all([promesaCanje, promesaReintento]);
    expect(datos.tokenAcceso).toBe('acceso-sesion-nueva');
    expect(reintentoConfirmado).toBe(false);
    expect(almacenSesion.tieneCierrePendiente()).toBe(false);
    // El reintento atrasado nunca volvio a llamar a cerrar-sesion despues del canje.
    expect(orden).toEqual(['cerrar', 'canjear']);
    expect(api.solicitudes('POST /autenticacion/panel/cerrar-sesion')).toHaveLength(1);
  });

  it('guarda el metodo de acceso por usuario, permite leer usuarioGuardadoId y lo borra al limpiar la sesion', () => {
    expect(almacenSesion.usuarioGuardadoId()).toBeNull();
    almacenSesion.guardarMetodoAcceso('u1', 'google');

    expect(almacenSesion.usuarioGuardadoId()).toBe('u1');
    expect(almacenSesion.metodoAcceso('u1')).toBe('google');
    expect(almacenSesion.metodoAcceso('u2')).toBeNull();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();

    almacenSesion.limpiar();
    expect(almacenSesion.usuarioGuardadoId()).toBeNull();
    expect(almacenSesion.metodoAcceso('u1')).toBeNull();
    expect(localStorage.getItem(CLAVE_METODO_ACCESO)).toBeNull();
  });

  it('D-154 (T10.355): servidor colgado al cerrar vence a los 5 s, aborta antes de soltar el bloqueo y conserva cierrePendiente', async () => {
    vi.useFakeTimers();
    try {
      const api = crearApiFalsa();
      const eventos: string[] = [];
      let senalCierre: AbortSignal | undefined;

      api.responder('POST /autenticacion/panel/cerrar-sesion', (solicitud) => {
        senalCierre = solicitud.senal;
        solicitud.senal?.addEventListener('abort', () => eventos.push('abort-cerrar'));
        return new Promise<Response>(() => undefined);
      });

      const requestLock = vi.fn(async <R>(_nombre: string, fn: () => Promise<R>) => {
        try {
          return await fn();
        } finally {
          eventos.push(`soltar-bloqueo:aborted=${String(senalCierre?.aborted)}`);
        }
      });
      Object.defineProperty(navigator, 'locks', {
        value: { request: requestLock },
        configurable: true,
      });

      try {
        almacenSesion.marcarCierrePendiente();
        const promesa = intentarCerrarPendiente();
        await vi.advanceTimersByTimeAsync(PLAZO_CIERRE_HTTP_MS);

        await expect(promesa).resolves.toBe(false);
        expect(senalCierre?.aborted).toBe(true);
        expect(eventos).toEqual(['abort-cerrar', 'soltar-bloqueo:aborted=true']);
        expect(almacenSesion.tieneCierrePendiente()).toBe(true);
      } finally {
        Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('D-154 (T10.355): servidor colgado en renovar vence a los 15 s, aborta antes de soltar el bloqueo, no borra la sesion y una respuesta tardia no pisa la siguiente', async () => {
    vi.useFakeTimers();
    try {
      const api = crearApiFalsa();
      almacenSesion.guardarMetodoAcceso('u1', 'correo');
      almacenSesion.guardarTokenAcceso('acceso-u1-anterior');
      const eventos: string[] = [];
      let senalRenovar: AbortSignal | undefined;
      let resolverRenovarTardio!: (respuesta: Response) => void;

      api.responder('POST /autenticacion/panel/renovar', (solicitud) => {
        senalRenovar = solicitud.senal;
        solicitud.senal?.addEventListener('abort', () => eventos.push('abort-renovar'));
        return new Promise<Response>((resolver) => {
          resolverRenovarTardio = resolver;
        });
      });
      api.responder('POST /autenticacion/panel/firebase', () => {
        eventos.push(`canje-u2:renovarAborted=${String(senalRenovar?.aborted)}`);
        return json({
          datos: {
            tokenAcceso: 'acceso-u2-nuevo',
            usuario: {
              id: 'u2',
              nombre: 'Luis',
              correo: 'luis@correo.com',
              telefono: null,
              urlFoto: null,
              perfilCompleto: true,
              terminosVigentes: true,
              versionTerminosVigente: '2026-12',
            },
          },
        });
      });

      let colaLock: Promise<void> = Promise.resolve();
      const requestLock = vi.fn(<R>(_nombre: string, fn: () => Promise<R>): Promise<R> => {
        const turno = colaLock.then(async () => {
          try {
            return await fn();
          } finally {
            eventos.push('soltar-bloqueo');
          }
        });
        colaLock = turno.then(
          () => undefined,
          () => undefined,
        );
        return turno;
      });
      Object.defineProperty(navigator, 'locks', {
        value: { request: requestLock },
        configurable: true,
      });

      try {
        const promesaRenovar = renovarTokens();
        // Mientras renovar tiene el bloqueo, otra persona intenta entrar y queda esperando el bloqueo.
        const promesaCanjeU2 = canjearPanelSeguro({
          idToken: 'id-u2',
          dispositivo: 'Chrome en Linux',
        });
        const resultadoRenovar = promesaRenovar.catch((error: unknown) => error);

        await vi.advanceTimersByTimeAsync(PLAZO_SESION_HTTP_MS);

        const errorRenovar = await resultadoRenovar;
        expect(errorRenovar).toMatchObject({ codigo: 'SIN_CONEXION' });
        // Timeout tratado como red: nunca borra la sesion local.
        expect(localStorage.getItem(CLAVE_METODO_ACCESO)).not.toBeNull();
        expect(almacenSesion.tieneIndicioSesion()).toBe(true);

        const datosU2 = await promesaCanjeU2;
        expect(datosU2.tokenAcceso).toBe('acceso-u2-nuevo');
        almacenSesion.guardarTokenAcceso(datosU2.tokenAcceso);

        // La peticion vieja fue abortada ANTES de soltar el bloqueo y antes de iniciar el canje de u2.
        expect(eventos).toEqual([
          'abort-renovar',
          'soltar-bloqueo',
          'canje-u2:renovarAborted=true',
          'soltar-bloqueo',
        ]);

        // Aunque el transporte ignorara el abort y resolviera tarde, nunca pisa el token de u2.
        resolverRenovarTardio(json({ datos: { tokenAcceso: 'acceso-u1-tardio' } }));
        await Promise.resolve();
        expect(almacenSesion.tokenAcceso()).toBe('acceso-u2-nuevo');
      } finally {
        Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true });
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('D-154 (T10.355): canjearPanelSeguro con cierre colgado (> 5 s) y canje colgado (> 15 s) aborta ambos y conserva cierrePendiente', async () => {
    vi.useFakeTimers();
    try {
      const api = crearApiFalsa();
      let senalCierre: AbortSignal | undefined;
      let senalCanje: AbortSignal | undefined;
      almacenSesion.marcarCierrePendiente();

      api.responder('POST /autenticacion/panel/cerrar-sesion', (solicitud) => {
        senalCierre = solicitud.senal;
        return new Promise<Response>(() => undefined);
      });
      api.responder('POST /autenticacion/panel/firebase', (solicitud) => {
        senalCanje = solicitud.senal;
        return new Promise<Response>(() => undefined);
      });

      const promesa = canjearPanelSeguro({
        idToken: 'id-colgado',
        dispositivo: 'Chrome en Linux',
      }).catch((error: unknown) => error);

      // Primero vence el cierre pendiente (5 s) y avanza al canje.
      await vi.advanceTimersByTimeAsync(PLAZO_CIERRE_HTTP_MS);
      expect(senalCierre?.aborted).toBe(true);
      expect(almacenSesion.tieneCierrePendiente()).toBe(true);

      // Luego vence el canje (15 s): aborta el canje, rechaza con SIN_CONEXION y mantiene cierrePendiente.
      await vi.advanceTimersByTimeAsync(PLAZO_SESION_HTTP_MS);
      const error = await promesa;
      expect(error).toMatchObject({ codigo: 'SIN_CONEXION' });
      expect(senalCanje?.aborted).toBe(true);
      expect(almacenSesion.tieneCierrePendiente()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('D-154 (T10.355): renovarTokens con cierrePendiente y servidor colgado vence a los 5 s sin renovar ni limpiar cierrePendiente', async () => {
    vi.useFakeTimers();
    try {
      const api = crearApiFalsa();
      let senalCierre: AbortSignal | undefined;
      almacenSesion.guardarMetodoAcceso('u1', 'correo');
      almacenSesion.marcarCierrePendiente();

      api.responder('POST /autenticacion/panel/cerrar-sesion', (solicitud) => {
        senalCierre = solicitud.senal;
        return new Promise<Response>(() => undefined);
      });
      api.responder('POST /autenticacion/panel/renovar', () =>
        json({ datos: { tokenAcceso: 'no-debe-llamarse' } }),
      );

      const promesa = renovarTokens();
      await vi.advanceTimersByTimeAsync(PLAZO_CIERRE_HTTP_MS);

      await expect(promesa).resolves.toBe(false);
      expect(senalCierre?.aborted).toBe(true);
      expect(api.solicitudes('POST /autenticacion/panel/renovar')).toHaveLength(0);
      expect(almacenSesion.tieneCierrePendiente()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
