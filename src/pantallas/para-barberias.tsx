import { ArrowDown, ArrowRight, CalendarDays, Check, ChevronDown } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';

import { DemoReserva } from '@/componentes/pagina-comercial/demo-reserva';
import { RedesOficialesBarlis } from '@/componentes/redes-oficiales-barlis';
import { Button } from '@/componentes/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/componentes/ui/tabs';
import { WordmarkBarlis } from '@/componentes/wordmark-barlis';
import { textos } from '@/textos';
import { textosParaBarberias } from '@/textos/para-barberias';

import './para-barberias.css';

const t = textosParaBarberias;

export function ParaBarberias() {
  useEffect(() => {
    const tituloAnterior = document.title;
    document.title = t.tituloPagina;
    return () => {
      document.title = tituloAnterior;
    };
  }, []);

  return (
    <div className="comercial" id="inicio">
      <meta name="description" content={t.descripcion} />
      <a className="comercial-salto sr-only focus:not-sr-only" href="#contenido-comercial">
        {t.saltar}
      </a>
      <header className="comercial-cabecera" data-tema="oscuro">
        <div className="comercial-ancho comercial-cabecera-interior">
          <a className="comercial-marca" href="#inicio">
            <WordmarkBarlis className="h-10" />
          </a>
          <nav aria-label={t.navegacion}>
            <a href="#demo">{t.demo}</a>
            <a href="#sistema">{t.sistema}</a>
            <a href="#planes">{t.planes}</a>
          </nav>
          <Button asChild variant="outline" size="sm" className="comercial-entrar">
            <Link to="/iniciar-sesion">{t.entrar}</Link>
          </Button>
        </div>
      </header>
      <main id="contenido-comercial" tabIndex={-1}>
        <Portada />
        <section
          id="demo"
          className="comercial-ancho comercial-seccion"
          aria-labelledby="titulo-demo"
        >
          <div className="comercial-encabezado-seccion">
            <div>
              <h2 id="titulo-demo">{t.demostracion.titulo}</h2>
              <p>{t.demostracion.descripcion}</p>
            </div>
            <p className="comercial-demo-etiqueta">{t.demostracion.etiqueta}</p>
          </div>
          <DemoReserva />
        </section>
        <Sistema />
        <Planes />
        <Preguntas />
        <section className="comercial-cierre" data-tema="oscuro" aria-labelledby="titulo-cierre">
          <div className="comercial-ancho">
            <div>
              <h2 id="titulo-cierre">{t.cierre.titulo}</h2>
              <p>{t.cierre.descripcion}</p>
            </div>
            <EnlaceRegistro />
          </div>
        </section>
      </main>
      <footer className="comercial-pie">
        <div className="comercial-ancho">
          <a className="comercial-marca" href="#inicio">
            <WordmarkBarlis className="h-10" />
          </a>
          <RedesOficialesBarlis />
          <div>
            <Link to="/terminos">{t.cierre.terminos}</Link>
            <Link to="/privacidad">{t.cierre.privacidad}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function EnlaceRegistro() {
  return (
    <Button asChild size="lg" className="comercial-accion">
      <Link to="/registro">
        {t.empezar}
        <ArrowRight strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </Button>
  );
}

function Portada() {
  return (
    <section className="comercial-portada" data-tema="oscuro" aria-labelledby="titulo-comercial">
      <div className="comercial-ancho comercial-portada-interior">
        <div className="comercial-portada-texto">
          <h1 id="titulo-comercial">{t.portada.titulo}</h1>
          <p className="comercial-portada-descripcion">{t.portada.descripcion}</p>
          <div className="comercial-portada-acciones">
            <EnlaceRegistro />
            <Button asChild variant="outline" size="lg" className="comercial-accion">
              <a href="#demo">
                {t.verDemo}
                <ArrowDown strokeWidth={1.75} aria-hidden="true" />
              </a>
            </Button>
          </div>
          <p className="comercial-portada-nota">{t.portada.sinTarjeta}</p>
        </div>
        <div className="comercial-portada-visual" aria-hidden="true">
          <img
            src={`${import.meta.env.BASE_URL}foto-portada.webp`}
            alt=""
            width={1024}
            height={1024}
            fetchPriority="high"
          />
          <div className="comercial-portada-ticket">
            <div className="comercial-portada-ticket-encabezado">
              <CalendarDays size={20} strokeWidth={1.75} />
              <span>{t.demostracion.confirmada}</span>
            </div>
            <strong>{t.demostracion.horarios[1]}</strong>
            <div className="comercial-portada-ticket-pie">
              <span>{t.demostracion.servicios[0].nombre}</span>
              <span>{t.demostracion.servicios[0].duracion}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Sistema() {
  return (
    <section id="sistema" className="comercial-sistema" aria-labelledby="titulo-sistema">
      <div className="comercial-ancho comercial-seccion">
        <h2 id="titulo-sistema">{t.producto.titulo}</h2>
        <Tabs defaultValue={t.producto.vistas[0].id} className="comercial-vistas">
          <TabsList aria-label={t.sistema} className="comercial-vistas-lista">
            {t.producto.vistas.map((vista) => (
              <TabsTrigger key={vista.id} value={vista.id}>
                {vista.nombre}
              </TabsTrigger>
            ))}
          </TabsList>
          {t.producto.vistas.map((vista) => (
            <TabsContent key={vista.id} value={vista.id} className="comercial-vista">
              <div className="comercial-vista-texto">
                <h3>{vista.titulo}</h3>
                <p>{vista.descripcion}</p>
                <ul>
                  {vista.puntos.map((punto) => (
                    <li key={punto}>
                      <Check size={18} strokeWidth={1.75} aria-hidden="true" />
                      <span>{punto}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div
                className={
                  vista.id === 'propietario'
                    ? 'comercial-captura comercial-captura-panel'
                    : 'comercial-captura'
                }
              >
                <img
                  src={`${import.meta.env.BASE_URL}imagenes-comerciales/${vista.imagen}`}
                  alt={vista.imagenAlternativa}
                  width={vista.ancho}
                  height={vista.alto}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}

function Planes() {
  const prestaciones = textos.suscripcion.comparacion;

  return (
    <section
      id="planes"
      className="comercial-ancho comercial-seccion"
      aria-labelledby="titulo-planes"
    >
      <div className="comercial-encabezado-seccion">
        <div>
          <h2 id="titulo-planes">{t.comparacion.titulo}</h2>
          <p>{t.comparacion.descripcion}</p>
        </div>
      </div>
      <div className="comercial-planes">
        <article className="comercial-plan">
          <h3>{t.comparacion.basico}</h3>
          <p>{t.comparacion.resumenBasico}</p>
          <strong>{t.comparacion.limites.basico}</strong>
          <ListaPrestaciones elementos={prestaciones.filter(({ ambos }) => ambos)} />
        </article>
        <article className="comercial-plan comercial-plan-pro">
          <h3>{t.comparacion.pro}</h3>
          <p>{t.comparacion.resumenPro}</p>
          <strong>{t.comparacion.limites.pro}</strong>
          <p className="comercial-incluye-basico">{t.comparacion.incluyeBasico}</p>
          <ListaPrestaciones elementos={prestaciones.filter(({ ambos }) => !ambos)} />
        </article>
      </div>
      <div className="comercial-planes-acciones">
        <p>{t.comparacion.precio}</p>
        <EnlaceRegistro />
      </div>
    </section>
  );
}

function ListaPrestaciones({ elementos }: { elementos: readonly { etiqueta: string }[] }) {
  return (
    <ul>
      {elementos.map(({ etiqueta }) => (
        <li key={etiqueta}>
          <Check size={18} strokeWidth={1.75} aria-hidden="true" />
          <span>{etiqueta}</span>
        </li>
      ))}
    </ul>
  );
}

function Preguntas() {
  return (
    <section className="comercial-preguntas" aria-labelledby="titulo-preguntas">
      <div className="comercial-ancho comercial-seccion">
        <h2 id="titulo-preguntas">{t.preguntas.titulo}</h2>
        <div>
          {t.preguntas.elementos.map(({ pregunta, respuesta }) => (
            <details key={pregunta}>
              <summary>
                {pregunta}
                <ChevronDown size={20} strokeWidth={1.75} aria-hidden="true" />
              </summary>
              <p>{respuesta}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
