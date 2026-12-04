// Página de inicio: lo primero que ve alguien antes de iniciar sesión
type Props = {
  alIniciarSesion: () => void;
  alRegistrarse: () => void;
};

const pasos = [
  { numero: '1', titulo: 'Haz la prueba de nivel', texto: 'En unos minutos te ubicamos entre A1 y C2 y te recomendamos historias de tu nivel.' },
  { numero: '2', titulo: 'Elige una historia', texto: 'Cada historia tiene personajes, escenas y capítulos cortos.' },
  { numero: '3', titulo: 'Avanza capítulo a capítulo', texto: 'Resuelve las actividades, gana XP y desbloquea lo que sigue de la trama.' },
];

const beneficios = [
  { titulo: 'Corrección al instante', texto: 'Cada respuesta se corrige en el momento y te explica el error.' },
  { titulo: 'Sin rankings ni duelos', texto: 'Solo compites contra tu propio progreso, a tu ritmo.' },
  { titulo: 'Una racha diaria', texto: 'Capítulos cortos para practicar un poco todos los días.' },
  { titulo: 'Una razón para seguir', texto: 'La historia te da contexto: quieres saber qué pasa después.' },
];

export default function InicioView({ alIniciarSesion, alRegistrarse }: Props) {
  return (
    <div className="inicio">
      <header className="inicio-barra">
        <span className="logo">LinguArena</span>
        <div className="inicio-acciones">
          <button className="btn btn-secundario" onClick={alIniciarSesion}>
            Iniciar sesión
          </button>
          <button className="btn btn-principal" onClick={alRegistrarse}>
            Registrarse
          </button>
        </div>
      </header>

      <section className="inicio-hero">
        <div>
          <h1>Aprende un idioma avanzando en una historia</h1>
          <p className="inicio-subtitulo">Cada capítulo trae actividades cortas. Complétalas y descubre qué pasa después.</p>
          <div className="inicio-acciones">
            <button className="btn btn-principal btn-grande" onClick={alRegistrarse}>
              Empezar ahora
            </button>
            <button className="btn btn-secundario btn-grande" onClick={alIniciarSesion}>
              Ya tengo cuenta
            </button>
          </div>
        </div>

        {/* Ejemplo de cómo se ve una escena con su actividad */}
        <div className="inicio-muestra" aria-hidden="true">
          <span className="inicio-etiqueta">Capítulo 1 · Welcome to the team</span>
          <p className="inicio-dialogo">
            <strong>Maya:</strong> Hi! I'm Maya. Your first deadline is on Friday.
          </p>
          <p className="inicio-pregunta">What does "deadline" mean?</p>
          <div className="inicio-opciones">
            <span className="inicio-opcion correcta">fecha límite</span>
            <span className="inicio-opcion">reunión</span>
            <span className="inicio-opcion">vacaciones</span>
          </div>
          <span className="inicio-xp">¡Correcto! +10 XP</span>
        </div>
      </section>

      <section className="inicio-seccion">
        <h2>Cómo funciona</h2>
        <div className="inicio-rejilla">
          {pasos.map((paso) => (
            <article key={paso.numero} className="inicio-tarjeta">
              <span className="inicio-numero">{paso.numero}</span>
              <h3>{paso.titulo}</h3>
              <p>{paso.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="inicio-seccion">
        <h2>Por qué funciona</h2>
        <div className="inicio-rejilla">
          {beneficios.map((beneficio) => (
            <article key={beneficio.titulo} className="inicio-tarjeta">
              <h3>{beneficio.titulo}</h3>
              <p>{beneficio.texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="inicio-docentes">
        <div>
          <h2>¿Eres docente?</h2>
          <p>Crea grupos con un código de invitación, asigna capítulos con fecha de entrega y revisa el progreso de cada estudiante.</p>
        </div>
        <button className="btn btn-principal btn-grande" onClick={alRegistrarse}>
          Crear cuenta de docente
        </button>
      </section>

      <footer className="inicio-pie">LinguArena · Aprende practicando, sin competir.</footer>
    </div>
  );
}