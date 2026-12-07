import { Estrellas } from '../components/actividades';
import { Alert, Button, Card } from '../components/ui';
import type { ResultadoFinalizacion } from '../tiposJuego';
import { IconoInsignia } from '../components/insignias';
import '../components/juego.css';

type Props = {
  resultado: ResultadoFinalizacion;
  titulo: string;
  alSiguiente: (capituloId: string) => void;
  alRepetir: () => void;
  alVolver: () => void;
};

export default function ResultadoView({ resultado, titulo, alSiguiente, alRepetir, alVolver }: Props) {
  const { aprobado, puntaje, estrellas, recompensas, nivelJugador, siguienteCapitulo, insigniasNuevas } = resultado;
  const puedeSeguir = aprobado && siguienteCapitulo && siguienteCapitulo.estado !== 'bloqueado';

  return (
    <div className="vista juego-resultado">
      <div className="vista-encabezado">
        <p className="texto-suave">{titulo}</p>
        <h1>{aprobado ? '¡Capítulo aprobado!' : 'Casi lo logras'}</h1>
      </div>

      <Card className="resultado-principal">
        <div className="resultado-puntaje">
          <span className="resultado-numero">{puntaje}</span>
          <span className="texto-suave">puntos de 100</span>
        </div>
        {aprobado ? <Estrellas cantidad={estrellas} /> : <p>Necesitas más aciertos en el primer intento para aprobar. ¡Inténtalo otra vez!</p>}
      </Card>

      <div className="rejilla-2">
        <Card titulo="Recompensas">
          {recompensas.xp > 0 || recompensas.monedas > 0 ? (
            <div className="recompensas">
              <span className="juego-chip juego-chip-xp">+{recompensas.xp} XP</span>
              <span className="juego-chip juego-chip-monedas">🪙 +{recompensas.monedas}</span>
            </div>
          ) : (
            <p className="texto-suave">
              {aprobado ? 'Ya habías aprobado este capítulo: las recompensas se dan solo la primera vez.' : 'Las recompensas llegan al aprobar.'}
            </p>
          )}
          {nivelJugador.subioNivel && (
            <Alert tipo="exito">
              ¡Subiste de nivel! Nivel {nivelJugador.anterior} → {nivelJugador.actual}
            </Alert>
          )}
        </Card>

        {insigniasNuevas.length > 0 && (
          <Card titulo="Insignias nuevas">
            <ul className="lista-insignias">
              {insigniasNuevas.map((l) => (
                <li key={l.insignia.id} className="insignia">
                  <IconoInsignia insignia={l.insignia} />
                  <div>
                    <strong>{l.insignia.nombre}</strong>
                    <p className="texto-suave">{l.insignia.descripcion}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      <div className="juego-acciones">
        {puedeSeguir && (
          <Button grande onClick={() => alSiguiente(siguienteCapitulo!.capituloId)}>
            Siguiente capítulo
          </Button>
        )}
        <Button variante="secundario" onClick={alRepetir}>
          Repetir capítulo
        </Button>
        <Button variante="secundario" onClick={alVolver}>
          Volver a la historia
        </Button>
      </div>
    </div>
  );
}