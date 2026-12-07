import { useState } from 'react';
import type { StorylineResumen } from '../tiposCatalogo';
import '../views/catalogo.css';

type Props = { storyline: StorylineResumen; alAbrir: (storylineId: string) => void };

export function Portada({ storyline }: { storyline: Pick<StorylineResumen, 'portadaUrl' | 'titulo' | 'nivelMCER'> }) {
  const [fallo, setFallo] = useState(false);
  return storyline.portadaUrl && !fallo ? (
    <img src={storyline.portadaUrl} alt="" loading="lazy" onError={() => setFallo(true)} />
  ) : (
    <div className="portada-vacia" aria-hidden="true">
      {storyline.nivelMCER}
    </div>
  );
}

export default function TarjetaStoryline({ storyline, alAbrir }: Props) {
  const capitulos = storyline.totalCapitulos === 1 ? '1 capítulo' : `${storyline.totalCapitulos} capítulos`;
  return (
    <button className="storyline-tarjeta" onClick={() => alAbrir(storyline.id)}>
      <div className="portada">
        <Portada storyline={storyline} />
        <span className="portada-nivel">Nivel {storyline.nivelMCER}</span>
        {storyline.recomendada && <span className="etiqueta-recomendada">Recomendada</span>}
      </div>
      <div className="storyline-cuerpo">
        <h3>{storyline.titulo}</h3>
        {storyline.descripcion && <p className="storyline-descripcion">{storyline.descripcion}</p>}
        <p className="storyline-meta">
          {storyline.tema}, {capitulos}
        </p>
      </div>
    </button>
  );
}
