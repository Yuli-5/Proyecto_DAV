import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card } from '../components/ui';
import { Portada } from '../components/TarjetaStoryline';
import type { Navegar } from '../tipos';
import type { CapituloResumen, StorylineDetalle } from '../tiposCatalogo';
import './catalogo.css';

type Props = { navegar: Navegar; storylineId: string };

const TEXTO_ESTADO = {
  bloqueado: 'Completa el capítulo anterior para abrirlo',
  disponible: 'Listo para jugar',
  en_curso: 'En curso',
  completado: 'Completado',
};

export default function StorylineView({ navegar, storylineId }: Props) {
  const [storyline, setStoryline] = useState<StorylineDetalle | null>(null);
  const [error, setError] = useState<{ texto: string; noExiste: boolean } | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    setStoryline(null);
    setError(null);
    api<StorylineDetalle>(`/storylines/${storylineId}`)
      .then((r) => vigente && setStoryline(r))
      .catch((err) => {
        if (!vigente) return;
        const apiErr = err instanceof ApiError ? err : null;
        setError({
          texto: apiErr ? apiErr.mensajeCompleto() : 'No se pudo cargar la historia.',
          noExiste: apiErr?.status === 404,
        });
      });
    return () => {
      vigente = false;
    };
  }, [storylineId, intento]);

  const volver = (
    <Button variante="secundario" className="volver" onClick={() => navegar('catalogo')}>
      Volver al catálogo
    </Button>
  );

  if (error) {
    return (
      <div className="vista">
        {volver}
        <Alert tipo="error">{error.noExiste ? 'Esta historia no existe o todavía no está publicada.' : error.texto}</Alert>
        {!error.noExiste && (
          <Button variante="secundario" onClick={() => setIntento(intento + 1)} style={{ alignSelf: 'flex-start' }}>
            Reintentar
          </Button>
        )}
      </div>
    );
  }
  if (!storyline) return <p className="cargando">Cargando historia...</p>;

  const completados = storyline.capitulos.filter((c) => c.estado === 'completado').length;
  const conEstado = storyline.capitulos.some((c) => c.estado);

  return (
    <div className="vista">
      {volver}

      <div className="storyline-cabecera">
        <div className="portada">
          <Portada storyline={storyline} />
        </div>
        <div>
          <div className="insignias-meta">
            <span className="chip">Nivel {storyline.nivelMCER}</span>
            <span className="chip">{storyline.tema}</span>
            {storyline.recomendada && <span className="chip chip-acento">Recomendada para ti</span>}
          </div>
          <h1>{storyline.titulo}</h1>
          {storyline.descripcion && <p className="texto-suave">{storyline.descripcion}</p>}
          {conEstado && (
            <p style={{ fontWeight: 700, marginTop: '0.75rem' }}>
              {completados} de {storyline.capitulos.length} capítulos completados
            </p>
          )}
        </div>
      </div>

      {storyline.personajes.length > 0 && (
        <Card titulo="Personajes">
          <div className="personajes">
            {storyline.personajes.map((p) => (
              <div key={p.nombre} className="personaje">
                <AvatarPersonaje nombre={p.nombre} url={p.avatarUrl} />
                <div>
                  <p style={{ fontWeight: 800 }}>{p.nombre}</p>
                  {p.descripcion && <p className="texto-suave">{p.descripcion}</p>}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <section aria-labelledby="titulo-capitulos">
        <h2 id="titulo-capitulos">Capítulos</h2>
        {storyline.capitulos.length === 0 && <p className="texto-suave">Esta historia todavía no tiene capítulos.</p>}
        <ol className="lista-capitulos">
          {storyline.capitulos.map((c) => (
            <FilaCapitulo key={c.id} capitulo={c} alJugar={() => navegar('jugarCapitulo', { capituloId: c.id, storylineId })} />
          ))}
        </ol>
      </section>
    </div>
  );
}

// Si la imagen no carga (o no hay), se muestra la inicial del personaje
function AvatarPersonaje({ nombre, url }: { nombre: string; url?: string | null }) {
  const [fallo, setFallo] = useState(false);
  return (
    <div className="avatar" aria-hidden="true">
      {url && !fallo ? <img src={url} alt="" onError={() => setFallo(true)} /> : nombre.charAt(0)}
    </div>
  );
}

function FilaCapitulo({ capitulo, alJugar }: { capitulo: CapituloResumen; alJugar: () => void }) {
  const { estado } = capitulo;
  const bloqueado = estado === 'bloqueado';
  return (
    <li className={`capitulo ${bloqueado ? 'capitulo-bloqueado' : ''} ${estado === 'completado' ? 'capitulo-completado' : ''}`}>
      <span className="capitulo-numero" aria-hidden="true">
        {bloqueado ? <Candado /> : capitulo.numero}
      </span>
      <div className="capitulo-info">
        <p className="capitulo-titulo">
          Capítulo {capitulo.numero}: {capitulo.titulo}
        </p>
        <p className="capitulo-estado">
          {estado ? TEXTO_ESTADO[estado] : `Puntaje mínimo para aprobar: ${capitulo.puntajeMinimo}%`}
        </p>
      </div>
      {capitulo.estrellas ? <Estrellas cantidad={capitulo.estrellas} /> : null}
      {estado && !bloqueado && (
        <Button variante={estado === 'completado' ? 'secundario' : 'principal'} onClick={alJugar}>
          {estado === 'en_curso' ? 'Continuar' : estado === 'completado' ? 'Jugar de nuevo' : 'Jugar'}
        </Button>
      )}
    </li>
  );
}

function Estrellas({ cantidad }: { cantidad: number }) {
  return (
    <span className="estrellas" role="img" aria-label={`${cantidad} de 3 estrellas`}>
      {[1, 2, 3].map((n) => (
        <svg key={n} width="22" height="22" viewBox="0 0 24 24" className={n <= cantidad ? 'estrella-llena' : 'estrella-vacia'} fill="currentColor" aria-hidden="true">
          <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z" />
        </svg>
      ))}
    </span>
  );
}

function Candado() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
