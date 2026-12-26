// Reglas y anticipo (/reglas, ADM-10, ADM-15, D-61 a D-65, RN-PNL-A; nodos 18:1450 y 19:1459).
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';

import type { ReglasBarberia, ServicioGestion } from '@/api/contrato';
import { conSesionGuardada, errorApi, json, membresia, perfilCon } from '@/pruebas/api-falsa';
import { crearUsuarioFalso, signInWithEmailAndPassword } from '@/pruebas/firebase-falso';
import { renderizarPanel, rutaActual } from '@/pruebas/renderizar';

const corteFino = membresia('PROPIETARIO', 'Corte Fino', 1);
const propietario = perfilCon([corteFino]);
const ID = corteFino.barberia.id;
const GET_BARBERIA = `GET /barberias/${ID}`;
const GET_SERVICIOS = `GET /barberias/${ID}/servicios`;
const PATCH_REGLAS = `PATCH /barberias/${ID}/reglas`;

const ID_BARBA = '6f1c2a40-0000-4000-8000-000000000601';
const ID_CORTE = '6f1c2a40-0000-4000-8000-000000000602';
const ID_COMBO = '6f1c2a40-0000-4000-8000-000000000603';
const ID_INACTIVO = '6f1c2a40-0000-4000-8000-000000000604';

beforeAll(() => {
  // jsdom no implementa estos metodos que usa Radix Select al abrirse por teclado/clic.
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = () => false;
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = () => undefined;
  }
});

function reglasBase(cambios: Partial<ReglasBarberia> = {}): ReglasBarberia {
  return {
    minutosMinCancelacion: 120,
    minutosMinAnticipacion: 30,
    diasMaxAnticipacion: 30,
    maxCitasActivas: 3,
    anticipoActivo: false,
    tipoAnticipo: 'FIJO',
    montoAnticipo: '2.00',
    porcentajeAnticipo: null,
    minutosPagoAnticipo: 30,
    alcanceAnticipo: 'TODOS',
    serviciosSinAnticipo: [],
    anticipoDisponible: false,
    modoBloqueos: 'AVISAR',
    ...cambios,
  };
}

function barberiaCon(reglas = reglasBase()) {
  return {
    id: ID,
    nombre: 'Corte Fino',
    descripcion: null,
    direccion: 'Av. 9 de Octubre 100',
    telefono: '+593991234567',
    urlPortada: null,
    abierta: true,
    calificacionPromedio: '0.00',
    totalResenas: 0,
    cierraA: null,
    esFavorita: false,
    precioDesde: '6.00',
    latitud: null,
    longitud: null,
    horarios: [],
    cierres: [],
    zonaHoraria: 'America/Guayaquil',
    reglas,
    publicada: true,
    activo: true,
  };
}

const SERVICIOS: ServicioGestion[] = [
  {
    id: ID_CORTE,
    nombre: 'Corte clásico',
    descripcion: null,
    etiquetasEstilo: ['fade'],
    precio: '10.00',
    duracionMinutos: 30,
    activo: true,
    sinAnticipo: false,
  },
  {
    id: ID_BARBA,
    nombre: 'Barba',
    descripcion: null,
    etiquetasEstilo: [],
    precio: '6.00',
    duracionMinutos: 15,
    activo: true,
    sinAnticipo: false,
  },
  {
    id: ID_COMBO,
    nombre: 'Corte y barba',
    descripcion: null,
    etiquetasEstilo: [],
    precio: '18.00',
    duracionMinutos: 45,
    activo: true,
    sinAnticipo: false,
  },
  {
    id: ID_INACTIVO,
    nombre: 'Servicio viejo',
    descripcion: null,
    etiquetasEstilo: [],
    precio: '2.00',
    duracionMinutos: 15,
    activo: false,
    sinAnticipo: false,
  },
];

const guardar = () => fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]!);

function elegirEnSelect(etiqueta: string, opcion: string) {
  const trigger = screen.getByRole('combobox', { name: etiqueta });
  fireEvent.keyDown(trigger, { key: 'ArrowDown' });
  fireEvent.click(screen.getByRole('option', { name: opcion }));
}

async function abrir(reglas = reglasBase(), servicios: ServicioGestion[] = SERVICIOS) {
  const api = conSesionGuardada(propietario);
  api.responder(`GET /barberias/${ID}/cuenta-pagos`, () =>
    json({ datos: { proveedor: 'simulada', ultimosCuatro: null, permitePayphone: false } }),
  );
  api.responder(GET_BARBERIA, () => json({ datos: barberiaCon(reglas) }));
  api.responder(GET_SERVICIOS, () => json({ datos: servicios, meta: { total: servicios.length } }));
  const resultado = renderizarPanel('/reglas');
  await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Reglas y anticipo' });
  await screen.findByText('Reglas de reserva');
  return { api, ...resultado };
}

describe('Reglas y anticipo (/reglas, ADM-10, ADM-15, D-61 a D-65)', () => {
  it('P2, P9 y D-154: Payphone exige confirmación, reautenticación, conserva campos si la clave falla y los borra al guardar', async () => {
    const api = conSesionGuardada(propietario);
    const ruta = `/barberias/${ID}/cuenta-pagos`;
    const cuenta = { proveedor: 'payphone', ultimosCuatro: null, permitePayphone: true };
    api.responder('GET ' + ruta, () => json({ datos: cuenta }));
    api.responder('PUT ' + ruta, () => json({ datos: { ...cuenta, ultimosCuatro: '2345' } }));
    api.responder(GET_BARBERIA, () => json({ datos: barberiaCon(reglasBase()) }));
    api.responder(GET_SERVICIOS, () =>
      json({ datos: SERVICIOS, meta: { total: SERVICIOS.length } }),
    );
    const { clienteConsultas } = renderizarPanel('/reglas');
    await screen.findByRole('heading', { level: 1, name: 'Mi barbería: Reglas y anticipo' });
    await screen.findByText('Reglas de reserva');
    fireEvent.click(
      await screen.findByText('Configurar Payphone de prueba', {}, { timeout: 4000 }),
    );
    expect(screen.queryByText('Conectar cuenta de prueba')).not.toBeInTheDocument();
    expect(screen.getByText(/Recibes aproximadamente \$4.71/)).toBeInTheDocument();
    expect(screen.getByText(/DeUna · Próximamente/)).toBeInTheDocument();
    const tienda = screen.getByLabelText('Store ID de prueba');
    const token = screen.getByLabelText('Token de prueba');
    fireEvent.change(tienda, { target: { value: 'tienda-demo' } });
    fireEvent.change(token, { target: { value: 'token-demo-2345' } });
    const boton = screen.getByRole('button', { name: 'Guardar credenciales de prueba' });
    expect(boton).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Confirmo que la aplicación/));
    fireEvent.click(boton);

    // Contraseña incorrecta: muestra error en el diálogo y NO borra tienda ni token.
    signInWithEmailAndPassword.mockRejectedValueOnce({ code: 'auth/wrong-password' });
    fireEvent.change(await screen.findByLabelText('Confirma con tu contraseña'), {
      target: { value: 'clave-mala' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y guardar cuenta' }));
    expect(await screen.findByText('Correo o contraseña incorrectos.')).toBeInTheDocument();
    expect(token).toHaveValue('token-demo-2345');
    expect(tienda).toHaveValue('tienda-demo');
    expect(api.solicitudes(`PUT ${ruta}`)).toHaveLength(0);

    // Contraseña correcta: envía idToken, guarda y borra los campos. Nunca quedan en caché.
    signInWithEmailAndPassword.mockResolvedValueOnce({
      user: crearUsuarioFalso({ tokens: ['tok-reauth-payphone'] }),
    });
    fireEvent.change(screen.getByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveBuena1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y guardar cuenta' }));

    expect(await screen.findByText(/••••2345/)).toBeInTheDocument();
    expect(api.solicitudes(`PUT ${ruta}`)[0]?.cuerpo).toEqual({
      proveedor: 'payphone',
      token: 'token-demo-2345',
      tienda: 'tienda-demo',
      pruebas: true,
      idToken: 'tok-reauth-payphone',
    });
    await waitFor(() => expect(token).toHaveValue(''));
    expect(tienda).toHaveValue('');
    const serializadoCache = JSON.stringify(
      clienteConsultas
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    );
    expect(serializadoCache).not.toContain('token-demo-2345');
    expect(serializadoCache).not.toContain('tienda-demo');
  });

  it('D-87, D-88 y D-154: vincular la demo pide reautenticación, habilita el interruptor y avisa del porcentaje anterior', async () => {
    const { api } = await abrir(reglasBase({ porcentajeAnticipo: 80 }));
    expect(screen.getByText(/porcentaje anterior/)).toBeInTheDocument();
    api.responder(`PUT /barberias/${ID}/cuenta-pagos`, () =>
      json({ datos: { proveedor: 'simulada', ultimosCuatro: '1234', permitePayphone: false } }),
    );
    api.responder(GET_BARBERIA, () =>
      json({ datos: barberiaCon(reglasBase({ anticipoDisponible: true })) }),
    );
    signInWithEmailAndPassword.mockResolvedValueOnce({
      user: crearUsuarioFalso({ tokens: ['tok-reauth-simulada'] }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Conectar cuenta de prueba' }));
    fireEvent.change(await screen.findByLabelText('Confirma con tu contraseña'), {
      target: { value: 'ClaveBuena1' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar y guardar cuenta' }));

    expect(await screen.findByText(/••••1234/)).toBeInTheDocument();
    expect(api.solicitudes(`PUT /barberias/${ID}/cuenta-pagos`)[0]?.cuerpo).toEqual({
      proveedor: 'simulada',
      idToken: 'tok-reauth-simulada',
    });
    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Pedir anticipo' })).toBeEnabled(),
    );
  });

  it('desde el menu Configuracion abre /reglas con valores en palabras, resumen en vivo y aviso hacia adelante', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/cuenta-pagos`, () =>
      json({ datos: { proveedor: 'simulada', ultimosCuatro: null, permitePayphone: false } }),
    );
    api.responder(GET_BARBERIA, () => json({ datos: barberiaCon() }));
    api.responder(GET_SERVICIOS, () =>
      json({ datos: SERVICIOS, meta: { total: SERVICIOS.length } }),
    );
    const { enrutador } = renderizarPanel('/servicios');

    const pestanas = await screen.findByRole('navigation', { name: 'Pestañas de Mi barbería' });
    fireEvent.click(within(pestanas).getByRole('link', { name: 'Reglas y anticipo' }));
    await screen.findByText('Reglas de reserva');

    expect(rutaActual(enrutador)).toBe('/reglas');
    expect(within(pestanas).getByRole('link', { name: 'Reglas y anticipo' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('combobox', { name: 'Cancelar hasta' })).toHaveTextContent('2 horas');
    expect(screen.getByRole('combobox', { name: 'Anticipación mínima' })).toHaveTextContent(
      '30 minutos',
    );
    expect(screen.getByRole('combobox', { name: 'Reservar hasta' })).toHaveTextContent('30 días');
    expect(screen.getByRole('spinbutton', { name: 'Citas activas' })).toHaveValue('3');

    expect(
      screen.getByText(
        'Tus clientes pueden reservar desde 30 minutos hasta 30 días antes, tener hasta 3 citas activas y cancelar desde la app hasta 2 horas antes.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/gratis/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Los cambios rigen solo hacia adelante: las citas existentes no se modifican ni se cancelan.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument();
  });

  it('agrega un valor guardado que no esta en la lista de plazos para no perderlo', async () => {
    await abrir(
      reglasBase({
        minutosMinCancelacion: 45,
        minutosMinAnticipacion: 90,
        diasMaxAnticipacion: 21,
      }),
    );

    expect(screen.getByRole('combobox', { name: 'Cancelar hasta' })).toHaveTextContent(
      '45 minutos',
    );
    expect(screen.getByRole('combobox', { name: 'Anticipación mínima' })).toHaveTextContent(
      '1 hora y 30 min',
    );
    expect(screen.getByRole('combobox', { name: 'Reservar hasta' })).toHaveTextContent('21 días');
  });

  it('RN-PNL-A, D-65: muestra el interruptor bloqueado y permite guardar los demas campos del anticipo y reservas', async () => {
    const { api } = await abrir();
    const respuesta = reglasBase({
      minutosMinCancelacion: 180,
      maxCitasActivas: 4,
      tipoAnticipo: 'PORCENTAJE',
      porcentajeAnticipo: 20,
      minutosPagoAnticipo: 60,
      alcanceAnticipo: 'CON_AUSENCIAS',
      serviciosSinAnticipo: [ID_BARBA],
    });
    api.responder(PATCH_REGLAS, () => json({ datos: respuesta }));

    const interruptor = screen.getByRole('switch', { name: 'Pedir anticipo' });
    expect(interruptor).toBeDisabled();
    expect(interruptor).not.toBeChecked();
    expect(screen.getByText('Con pagos en línea')).toBeInTheDocument();
    expect(screen.getByText('Conecta una cuenta para activar el anticipo.')).toBeInTheDocument();

    elegirEnSelect('Cancelar hasta', '3 horas');
    fireEvent.click(screen.getByRole('button', { name: 'Sumar 1 cita activa' }));
    fireEvent.click(screen.getByRole('button', { name: 'Porcentaje' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Porcentaje' }), {
      target: { value: '20' },
    });
    fireEvent.click(screen.getByRole('button', { name: '60 min' }));
    fireEvent.click(screen.getByRole('button', { name: 'Solo quienes faltaron' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Barba/ }));

    expect(
      screen.getByText(
        'Tus clientes pueden reservar desde 30 minutos hasta 30 días antes, tener hasta 4 citas activas y cancelar desde la app hasta 3 horas antes.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Tienes cambios sin guardar')).toBeInTheDocument();

    guardar();

    expect(await screen.findByText('Guardamos las reglas y el anticipo.')).toBeInTheDocument();
    const [solicitud] = api.solicitudes(PATCH_REGLAS);
    expect(solicitud?.cuerpo).toEqual({
      minutosMinCancelacion: 180,
      maxCitasActivas: 4,
      tipoAnticipo: 'PORCENTAJE',
      porcentajeAnticipo: 20,
      minutosPagoAnticipo: 60,
      alcanceAnticipo: 'CON_AUSENCIAS',
      serviciosSinAnticipo: [ID_BARBA],
    });
    expect(solicitud?.cuerpo).not.toHaveProperty('anticipoActivo');
  });

  it('D-80: el modo de los bloqueos del equipo se elige en palabras y se envía solo', async () => {
    const { api } = await abrir();
    api.responder(PATCH_REGLAS, () => json({ datos: reglasBase({ modoBloqueos: 'APROBAR' }) }));

    expect(screen.getByText('Bloqueos de tu equipo')).toBeInTheDocument();
    const selector = screen.getByRole('combobox', { name: 'Cuando un barbero bloquea su agenda' });
    expect(selector).toHaveTextContent('Avisarme');
    expect(
      screen.getByText(
        'Si vuelves a «Avisarme», los bloqueos que esperan tu aprobación se aprueban solos.',
      ),
    ).toBeInTheDocument();

    elegirEnSelect('Cuando un barbero bloquea su agenda', 'Pedir mi aprobación');
    guardar();

    expect(await screen.findByText('Guardamos las reglas y el anticipo.')).toBeInTheDocument();
    expect(api.solicitudes(PATCH_REGLAS).map((solicitud) => solicitud.cuerpo)).toEqual([
      { modoBloqueos: 'APROBAR' },
    ]);
  });

  it('D-61: la vista previa usa calcularMontoAnticipo sobre el servicio activo mas barato y el mas caro', async () => {
    await abrir();

    // Con FIJO $2.00: ignora Servicio viejo ($2.00, inactivo); usa Barba ($6.00) y Corte y barba ($18.00).
    expect(screen.getByText('Barba $6.00 → anticipo $2.00')).toBeInTheDocument();
    expect(screen.getByText('Corte y barba $18.00 → anticipo $2.00')).toBeInTheDocument();
    expect(screen.queryByText(/Servicio viejo \$2\.00 →/)).not.toBeInTheDocument();

    // Fijo mayor que el precio del servicio mas barato: tope en la mitad ($3.00).
    fireEvent.change(screen.getByLabelText('Monto fijo (USD)'), { target: { value: '8.00' } });
    expect(screen.getByText('Barba $6.00 → anticipo $3.00')).toBeInTheDocument();
    expect(screen.getByText('Corte y barba $18.00 → anticipo $8.00')).toBeInTheDocument();

    // Porcentaje 15%: 15% de $6.00 = $0.90 -> minimo $1.00; 15% de $18.00 = $2.70.
    fireEvent.click(screen.getByRole('button', { name: 'Porcentaje' }));
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Porcentaje' }), {
      target: { value: '15' },
    });
    expect(screen.getByText('Barba $6.00 → anticipo $1.00')).toBeInTheDocument();
    expect(screen.getByText('Corte y barba $18.00 → anticipo $2.70')).toBeInTheDocument();
    expect(screen.getByText('Modo de prueba: no se hace ningún cobro real.')).toBeInTheDocument();
  });

  it('T8.64: sin monto ni porcentaje guardados muestra ejemplos por defecto sin error inicial', async () => {
    await abrir(reglasBase({ montoAnticipo: null, porcentajeAnticipo: null }));

    expect(screen.getByText('Barba $6.00 → anticipo $2.00')).toBeInTheDocument();
    expect(screen.getByText('Corte y barba $18.00 → anticipo $2.00')).toBeInTheDocument();
    expect(
      screen.queryByText('Completa un monto o porcentaje válido para ver el cálculo.'),
    ).not.toBeInTheDocument();
  });

  it('sin servicios muestra estado vacio en exclusiones y en la vista previa', async () => {
    await abrir(reglasBase(), []);

    expect(screen.getByText('Aún no tienes servicios')).toBeInTheDocument();
    expect(
      screen.getByText('Agrega al menos un servicio activo para ver ejemplos de anticipo.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar servicio' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agregar servicio' })).toHaveAttribute(
      'href',
      '/servicios/nuevo',
    );
  });

  it('funciona con teclado en ayuda ⓘ y en maxCitasActivas', async () => {
    await abrir();

    const ayuda = screen.getByRole('button', { name: 'Ayuda: Cancelar hasta' });
    fireEvent.keyDown(ayuda, { key: 'Enter' });
    expect(
      await screen.findByText(
        'El cliente puede cancelar desde la app hasta 2 horas antes de la cita. Después de esto, debe llamar.',
      ),
    ).toBeInTheDocument();

    const campoCitas = screen.getByRole('spinbutton', { name: 'Citas activas' });
    fireEvent.keyDown(campoCitas, { key: 'ArrowUp' });
    expect(campoCitas).toHaveValue('4');
  });

  it('muestra errores de validacion de la API junto al campo y ANTICIPO_NO_DISPONIBLE como alerta', async () => {
    const { api } = await abrir(reglasBase({ anticipoDisponible: true }));
    api.responder(
      PATCH_REGLAS,
      () =>
        errorApi('DATOS_INVALIDOS', 422, [
          { campo: 'montoAnticipo', mensaje: 'El monto debe estar entre 1.00 y 999.99' },
        ]),
      () => errorApi('ANTICIPO_NO_DISPONIBLE', 409),
    );

    fireEvent.change(screen.getByLabelText('Monto fijo (USD)'), { target: { value: '5.00' } });
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Revisa los datos marcados.');
    expect(screen.getByText('El monto debe estar entre 1.00 y 999.99')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('switch', { name: 'Pedir anticipo' }));
    guardar();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El anticipo aún no está disponible. Se habilitará cuando activemos los pagos en línea.',
    );
  });

  it('muestra estado de carga y estado de error con Reintentar', async () => {
    const api = conSesionGuardada(propietario);
    api.responder(`GET /barberias/${ID}/cuenta-pagos`, () =>
      json({ datos: { proveedor: 'simulada', ultimosCuatro: null, permitePayphone: false } }),
    );
    api.responder(
      GET_BARBERIA,
      () => errorApi('INTERNO', 500),
      () => json({ datos: barberiaCon() }),
    );
    api.responder(GET_SERVICIOS, () =>
      json({ datos: SERVICIOS, meta: { total: SERVICIOS.length } }),
    );

    renderizarPanel('/reglas');
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar las reglas.');

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Reglas de reserva')).toBeInTheDocument();
  });
});
