// Paginas legales publicas sin sesion: /terminos y /privacidad (D-53, RN-CTA-A, LOPDP).
// Contenido base de api/docs/especificaciones/legal-lopdp.md, sin dangerouslySetInnerHTML.
import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { VERSION_TERMINOS_VIGENTE } from '@/api/contrato';
import { Card, CardContent, CardHeader, CardTitle } from '@/componentes/ui/card';
import { tipografia } from '@/tema';
import { textos } from '@/textos';
import { cn } from '@/utilidades/cn';

interface SeccionLegalProps {
  titulo: string;
  children: ReactNode;
}

function SeccionLegal({ titulo, children }: SeccionLegalProps) {
  return (
    <section className="grid gap-2">
      <h2 className={cn(tipografia.subtitulo, 'text-tinta')}>{titulo}</h2>
      <div className={cn(tipografia.cuerpo, 'grid gap-2 text-texto-secundario')}>{children}</div>
    </section>
  );
}

interface MarcoLegalProps {
  titulo: string;
  otraRuta: string;
  textoOtraRuta: string;
  children: ReactNode;
}

function MarcoLegal({ titulo, otraRuta, textoOtraRuta, children }: MarcoLegalProps) {
  const t = textos.terminos;

  return (
    <main className="min-h-dvh bg-fondo px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-6 flex flex-wrap items-baseline justify-between gap-4 px-1">
          <div>
            <p className={cn(tipografia.etiqueta, 'text-acento-texto')}>{textos.marca.nombre}</p>
            <h1 className={cn(tipografia.tituloGrande, 'mt-1 text-tinta')}>{titulo}</h1>
            <p className={cn(tipografia.textoChico, 'mt-1 text-texto-secundario')}>
              {t.versionVigente(VERSION_TERMINOS_VIGENTE)}
            </p>
          </div>
          <nav className="flex flex-wrap gap-4" aria-label="Enlaces legales">
            <Link
              to={otraRuta}
              className={cn(
                tipografia.textoChico,
                'font-semibold text-tinta underline underline-offset-2',
              )}
            >
              {textoOtraRuta}
            </Link>
            <Link
              to="/"
              className={cn(
                tipografia.textoChico,
                'font-semibold text-texto-secundario hover:text-tinta hover:underline',
              )}
            >
              {t.volverInicio}
            </Link>
          </nav>
        </header>

        <div
          role="note"
          className={cn(
            tipografia.textoChico,
            'mb-6 rounded-xl border border-acento/40 bg-superficie px-4 py-3 font-medium text-tinta',
          )}
        >
          {t.avisoBorrador} — {t.versionVigente(VERSION_TERMINOS_VIGENTE)}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{titulo}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6">{children}</CardContent>
        </Card>
      </div>
    </main>
  );
}

export function Terminos() {
  const t = textos.terminos;

  return (
    <MarcoLegal titulo={t.tituloTerminos} otraRuta="/privacidad" textoOtraRuta={t.verPrivacidad}>
      <SeccionLegal titulo="1. Identificación del servicio">
        <p>
          Barlis es una plataforma tecnológica operada por [Nombre o razón social del titular], con
          RUC [RUC] y domicilio en [Ciudad, provincia, Ecuador], correo de contacto
          [correo@dominio.ec] (&ldquo;Barlis&rdquo;). Permite a clientes descubrir barberías,
          agendar y gestionar citas, recibir avisos y utilizar un asesor de estilo con inteligencia
          artificial, y a barberías administrar su agenda, servicios y personal.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="2. Aceptación y cambios de versión">
        <p>
          Al marcar la casilla de aceptación al crear una cuenta o completar tu perfil aceptas estos
          Términos y la Política de privacidad. Guardamos la fecha y la versión aceptada. Si
          actualizamos los Términos de forma sustancial, incrementaremos la versión y te pediremos
          aceptarlos nuevamente antes de continuar usando la aplicación o el panel web.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="3. Cuenta y veracidad de datos">
        <p>
          Debes ser mayor de 18 años (o contar con autorización de tu representante legal) y
          proporcionar información veraz (nombre, correo verificado y teléfono). Eres responsable de
          la seguridad de tu cuenta y de la actividad realizada con ella. Barlis puede suspender o
          desactivar cuentas que incumplan estos Términos o realicen un uso fraudulento o abusivo.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="4. Reservas, cancelaciones y reseñas">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Las barberías son responsables directas de los servicios prestados, precios, horarios y
            atención en el local; Barlis actúa como intermediario tecnológico.
          </li>
          <li>
            Cada barbería fija su plazo mínimo de cancelación y, cuando aplique, las condiciones de
            anticipo mostradas antes de confirmar la cita.
          </li>
          <li>
            Las reseñas solo pueden publicarse tras completar una cita real, deben reflejar una
            experiencia genuina, no pueden incluir enlaces, lenguaje ofensivo ni datos personales de
            terceros, y pueden ser reportadas por la barbería para revisión manual.
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="5. Asesor de estilo con inteligencia artificial">
        <p>
          Las recomendaciones de corte y las imágenes generadas por &ldquo;Pruébatelo&rdquo; son
          orientativas y constituyen una simulación. No garantizan un resultado idéntico al corte
          físico, que depende del criterio del barbero y de las características reales del cabello.
        </p>
      </SeccionLegal>

      <SeccionLegal titulo="6. Limitación de responsabilidad y ley aplicable">
        <p>
          Barlis se ofrece &ldquo;tal cual&rdquo; y no garantiza disponibilidad ininterrumpida por
          fallas de red o de terceros. Estos Términos se rigen por las leyes de la República del
          Ecuador; cualquier controversia se someterá a los jueces competentes de [Ciudad, Ecuador].
        </p>
      </SeccionLegal>
    </MarcoLegal>
  );
}

export function Privacidad() {
  const t = textos.terminos;

  return (
    <MarcoLegal titulo={t.tituloPrivacidad} otraRuta="/terminos" textoOtraRuta={t.verTerminos}>
      <p className={cn(tipografia.cuerpo, 'text-texto-secundario')}>
        Esta Política explica cómo [Nombre o razón social del titular] trata tus datos personales
        conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador (LOPDP) y su
        reglamento.
      </p>

      <SeccionLegal titulo="1. Responsable del tratamiento y contacto">
        <ul className="list-disc space-y-1 pl-5">
          <li>Responsable: [Nombre o razón social del titular] · RUC [RUC]</li>
          <li>Domicilio: [Dirección, ciudad, Ecuador]</li>
          <li>Correo para derechos de datos personales (LOPDP): [privacidad@dominio.ec]</li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="2. Datos personales que tratamos">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Cuenta y perfil:</strong> nombre, correo electrónico, número de teléfono,
            identificador de autenticación de Firebase y, si decides subirla, foto de perfil.
          </li>
          <li>
            <strong>Citas y actividad:</strong> barbería, servicio, barbero asignado, fecha y hora,
            notas para el barbero, historial de estados, reseñas publicadas, barberías favoritas,
            inscripciones en lista de espera y preferencias de notificación.
          </li>
          <li>
            <strong>Foto de referencia para una cita (opcional):</strong> imagen del estilo deseado
            que subes voluntariamente para mostrársela a tu barbero.
          </li>
          <li>
            <strong>
              Asesor de estilo con IA (opcional, con consentimiento previo explícito):
            </strong>{' '}
            tu foto del rostro se envía cifrada en tránsito al proveedor de IA únicamente en memoria
            para generar recomendaciones o una simulación (&ldquo;Pruébatelo&rdquo;). Nunca
            almacenamos la foto de tu rostro ni la imagen simulada en servidores, discos, base de
            datos ni en tu teléfono. Solo guardamos los rasgos textuales y la recomendación, junto
            con tu consentimiento revocable desde el Perfil.
          </li>
          <li>
            <strong>Notificaciones push:</strong> token del dispositivo (Expo Push Service) y
            plataforma (Android/iOS), más el historial de notificaciones de tu bandeja en la app.
          </li>
          <li>
            <strong>Ubicación (opcional y bajo demanda):</strong> solo se solicita cuando tocas
            &ldquo;Cerca de ti&rdquo; en Explorar. Tus coordenadas se usan únicamente en memoria
            para ordenar las barberías por distancia; nunca las almacenamos.
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="2.1 Clientes registrados por una barbería sin cuenta en Barlis">
        <p className="font-medium text-tinta">Pendiente de revisión legal</p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Qué datos se guardan:</strong> solo el nombre y el teléfono que la barbería
            registra de una persona que no tiene cuenta en Barlis.
          </li>
          <li>
            <strong>Para qué:</strong> únicamente para gestionar su cita (agendarla, atenderla y
            contactar a la persona por esa cita). No se usan para otros fines ni se le envían
            avisos.
          </li>
          <li>
            <strong>Quién los trata:</strong> la barbería es la responsable del tratamiento y Barlis
            los trata por su cuenta, como encargado del tratamiento.
          </li>
          <li>
            <strong>Conservación:</strong> mientras la cita exista en el historial de la barbería;
            luego solo queda el registro anonimizado de la cita.
          </li>
          <li>
            <strong>Cómo pedir su eliminación:</strong> escribiendo a la barbería o a
            [privacidad@dominio.ec]; se borran cuando la barbería o la persona lo solicitan.
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="3. Finalidades y bases de legitimación (art. 7 LOPDP)">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Ejecución de la relación contractual:</strong> crear tu cuenta, gestionar
            reservas, enviar avisos esenciales de citas y permitir la operación de las barberías.
          </li>
          <li>
            <strong>Consentimiento explícito:</strong> uso del Asesor de estilo con IA,
            notificaciones opcionales, carga de foto de perfil o de referencia y uso puntual de
            ubicación.
          </li>
          <li>
            <strong>Obligaciones legales e interés legítimo:</strong> conservación anonimizada de
            citas, pagos y auditoría para integridad contable y prevención de fraude.
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="4. Encargados y transferencias internacionales">
        <ul className="list-disc space-y-1 pl-5">
          <li>Google Firebase Authentication (gestión segura del acceso).</li>
          <li>Google Gemini API (plan de pago sin entrenamiento, procesamiento efímero).</li>
          <li>Expo Push Service / Google FCM / Apple APNs (entrega de avisos push).</li>
          <li>
            Proveedor de infraestructura y almacenamiento de archivos ([Proveedor hosting / S3]).
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="5. Plazos de conservación">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Foto del rostro (Asesor IA y &ldquo;Pruébatelo&rdquo;): 0 segundos (descartada en
            memoria).
          </li>
          <li>Ubicación del cliente: 0 segundos tras responder la búsqueda.</li>
          <li>
            Foto de referencia de cita: eliminada cuando la cita se completa, cancela o queda
            ausente.
          </li>
          <li>Bandeja de notificaciones: purgada automáticamente a los 60 días.</li>
          <li>
            Cuenta y perfil: mientras mantengas tu cuenta activa. Al eliminarla, tus datos
            identificativos se anonimizan y tus datos auxiliares se borran de inmediato.
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="6. Derechos del titular (LOPDP)">
        <p>
          Puedes ejercer tus derechos de acceso, rectificación, eliminación, oposición, suspensión,
          portabilidad y revocación del consentimiento directamente desde la app o escribiendo a
          [privacidad@dominio.ec] (plazo legal de respuesta de 15 días), o ante la Superintendencia
          de Protección de Datos Personales del Ecuador.
        </p>
        <p>
          Para consultar los pasos detallados y qué datos se borran o se conservan anonimizados,
          visita{' '}
          <Link
            to="/eliminar-cuenta"
            className="font-semibold text-tinta underline underline-offset-2"
          >
            {t.verEliminarCuenta}
          </Link>
          .
        </p>
      </SeccionLegal>
    </MarcoLegal>
  );
}

// Pagina publica requerida por Google Play (RNF-22, D-56, T8.13). Sin marcadores entre corchetes:
// si VITE_CORREO_PRIVACIDAD no esta definido, explica unicamente el flujo desde la app.
export function EliminarCuenta() {
  const t = textos.terminos;
  const correoPrivacidad = (import.meta.env.VITE_CORREO_PRIVACIDAD ?? '').trim();

  return (
    <MarcoLegal
      titulo={t.tituloEliminarCuenta}
      otraRuta="/privacidad"
      textoOtraRuta={t.verPrivacidad}
    >
      <SeccionLegal titulo="1. Cómo eliminar tu cuenta desde la app Barlis o el panel web">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Abre Barlis o inicia sesión en el panel web con tu cuenta.</li>
          <li>
            En la app, ve a la pestaña <strong>Perfil</strong> y desplázate hasta el final; en el
            panel web, entra a <strong>Perfil</strong> (si administras una barbería) o a{' '}
            <strong>Eliminar mi cuenta</strong> desde la pantalla inicial si no tienes barberías
            activas.
          </li>
          <li>
            Toca o haz clic en <strong>Eliminar mi cuenta</strong>.
          </li>
          <li>
            Escribe la palabra <strong>ELIMINAR</strong> y confirma tu identidad volviendo a
            autenticarte con tu contraseña o tu cuenta de Google.
          </li>
        </ol>
        {correoPrivacidad ? (
          <p className="mt-2">
            Si ya desinstalaste la app o no puedes acceder, puedes solicitar la eliminación
            escribiendo desde tu correo registrado a{' '}
            <a
              href={`mailto:${correoPrivacidad}?subject=${encodeURIComponent('Solicitud de eliminación de cuenta')}`}
              className="font-semibold text-tinta underline underline-offset-2"
            >
              {correoPrivacidad}
            </a>{' '}
            con el asunto &ldquo;Solicitud de eliminación de cuenta&rdquo;.
          </p>
        ) : null}
      </SeccionLegal>

      <SeccionLegal titulo="2. Condiciones previas">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            Si eres <strong>propietario activo</strong> de una barbería activa, primero debes cerrar
            la barbería o transferir la propiedad a otro propietario desde <strong>Barbería</strong>{' '}
            en el panel web. Si cierras la barbería y luego eliminas tu cuenta sin que quede otro
            propietario activo, no se podrá reabrir.
          </li>
          <li>
            Si eres <strong>barbero</strong> con citas futuras asignadas, primero deben completarse,
            reasignarse o cancelarse con aviso a los clientes.
          </li>
        </ul>
      </SeccionLegal>

      <SeccionLegal titulo="3. Qué datos se eliminan y cuáles se conservan anonimizados">
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong>Se eliminan de inmediato:</strong> tus inscripciones en lista de espera, tus
            tokens de notificaciones push, tu bandeja de notificaciones, tus preferencias de aviso,
            tu foto de perfil, fotos de referencia activas, tus sesiones activas y tu acceso en
            Firebase Authentication. Además, se cancelan automáticamente tus citas futuras como
            cliente y se avisa a los barberos afectados.
          </li>
          <li>
            <strong>Se conservan de forma anonimizada (sin tu nombre, correo ni teléfono):</strong>{' '}
            el registro histórico de citas pasadas, pagos registrados, reseñas (mostradas como{' '}
            <em>Cliente de Barlis</em>) y registros técnicos de auditoría, para preservar la
            integridad contable de las barberías y obligaciones legales. Tu registro interno de
            usuario queda anonimizado e inactivo de forma irreversible.
          </li>
        </ul>
      </SeccionLegal>

      <p className={cn(tipografia.textoChico, 'text-texto-secundario')}>
        También puedes consultar nuestros{' '}
        <Link to="/terminos" className="font-semibold text-tinta underline underline-offset-2">
          {t.enlaceTerminos}
        </Link>
        .
      </p>
    </MarcoLegal>
  );
}
