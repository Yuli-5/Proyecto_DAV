import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { Actividad, BarraEstado, textoRespuesta } from '../components/actividades';
import { Alert, Button, Card } from '../components/ui';
import type { Navegar } from '../tipos';
import type {
  CapituloJuego,
  EstadoEstudiante,
  ModoActividad,
  PistaEntregada,
  ProgresoCapitulo,
  Respuesta,
  ResultadoFinalizacion,
  ResultadoIntento,
} from '../tiposJuego.js';
import ResultadoView from './ResultadoView';
import '../components/juego.css';

type Props = {
  capituloId: string;
  estado: EstadoEstudiante;
  alCambiarEstado: (estado: EstadoEstudiante) => void;
  navegar: Navegar;
};

export default function JugarCapituloView({ capituloId, estado, alCambiarEstado, navegar }: Props) {
  const [ronda, setRonda] = useState(0);
  const [fin, setFin] = useState<{ resultado: ResultadoFinalizacion; titulo: string; storylineId: string } | null>(null);
  const volverAHistoria = (storylineId?: string) => navegar(storylineId ? 'storyline' : 'catalogo', storylineId ? { storylineId } : {});

  if (fin)
    return (
      <ResultadoView
        resultado={fin.resultado}
        titulo={fin.titulo}
        alSiguiente={(siguienteId) => navegar('jugarCapitulo', { capituloId: siguienteId, storylineId: fin.storylineId })}
        alRepetir={() => {
          setFin(null);
          setRonda((r) => r + 1);
        }}
        alVolver={() => volverAHistoria(fin.storylineId)}
      />
    );

  return (
    <Partida
      key={ronda}
      capituloId={capituloId}
      estado={estado}
      alCambiarEstado={alCambiarEstado}
      alTerminar={(resultado, titulo, storylineId) => setFin({ resultado, titulo, storylineId })}
      alVolver={volverAHistoria}
    />
  );
}

type PropsPartida = {
  capituloId: string;
  estado: EstadoEstudiante;
  alCambiarEstado: (estado: EstadoEstudiante) => void;
  alTerminar: (resultado: ResultadoFinalizacion, titulo: string, storylineId: string) => void;
  alVolver: (storylineId?: string) => void;
};

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

function Partida({ capituloId, estado, alCambiarEstado, alTerminar, alVolver }: PropsPartida) {
  const [capitulo, setCapitulo] = useState<CapituloJuego | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [indiceEscena, setIndiceEscena] = useState(0);
  const [indiceActividad, setIndiceActividad] = useState(0);
  const [resultado, setResultado] = useState<ResultadoIntento | null>(null);
  const [intentoLocal, setIntentoLocal] = useState(0); // para reiniciar el componente al reintentar
  const [enviando, setEnviando] = useState(false);
  const [pistas, setPistas] = useState<Record<string, string>>({});
  const [errorPista, setErrorPista] = useState<string | null>(null);
  const [finalizando, setFinalizando] = useState(false);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const progreso = await api<ProgresoCapitulo & { modos?: Record<string, ModoActividad> }>(`/capitulos/${capituloId}/inicio`, {
          method: 'POST',
        });
        const leido = await api<CapituloJuego>(`/capitulos/${capituloId}`);
        if (!activo) return;
        // El GET /capitulos/{id} de Integrante 2 no trae el "modo": lo completo con el que manda /inicio
        const modos = progreso.modos ?? {};
        const datos: CapituloJuego = {
          ...leido,
          escenas: leido.escenas.map((e) => ({
            ...e,
            actividades: e.actividades.map((a) => ({ ...a, modo: a.modo ?? modos[a.id] ?? 'opcion_unica' })),
          })),
        };
        const indice = datos.escenas.findIndex((e) => e.orden === progreso.escenaActual);
        setCapitulo(datos);
        setIndiceEscena(Math.max(0, indice));
      } catch (err) {
        if (activo) setError(mensajeDe(err));
      }
    })();
    return () => {
      activo = false;
    };
  }, [capituloId]);

  if (error)
    return (
      <div className="vista">
        <Alert tipo="error">{error}</Alert>
        <div>
          <Button variante="secundario" onClick={() => alVolver()}>
            Volver
          </Button>
        </div>
      </div>
    );
  if (!capitulo) return <p className="cargando">Cargando capítulo...</p>;

  const escena = capitulo.escenas[indiceEscena];
  const actividad = escena?.actividades[indiceActividad];
  const esUltimaEscena = indiceEscena === capitulo.escenas.length - 1;
  const escenaTerminada = !actividad;

  async function responder(respuesta: Respuesta) {
    if (!actividad) return;
    setEnviando(true);
    try {
      const r = await api<ResultadoIntento>(`/actividades/${actividad.id}/intentos`, { method: 'POST', body: { respuesta } });
      setResultado(r);
      alCambiarEstado(r.estudiante);
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setEnviando(false);
    }
  }

  async function pedirPista() {
    if (!actividad) return;
    setErrorPista(null);
    try {
      const p = await api<PistaEntregada>(`/actividades/${actividad.id}/pista`, { method: 'POST' });
      setPistas({ ...pistas, [actividad.id]: p.pista });
      alCambiarEstado({ ...estado, monedas: p.monedasRestantes });
    } catch (err) {
      setErrorPista(mensajeDe(err));
    }
  }

  function continuar() {
    if (resultado && !resultado.intento.esCorrecta) {
      setResultado(null);
      setIntentoLocal((n) => n + 1);
      return;
    }
    setResultado(null);
    setErrorPista(null);
    setIndiceActividad((i) => i + 1);
  }

  function siguienteEscena() {
    setIndiceEscena((i) => i + 1);
    setIndiceActividad(0);
  }

  async function finalizar() {
    setFinalizando(true);
    try {
      const r = await api<ResultadoFinalizacion>(`/capitulos/${capituloId}/finalizacion`, { method: 'POST' });
      alCambiarEstado(r.estudiante);
      alTerminar(r, capitulo!.titulo, capitulo!.storylineId);
    } catch (err) {
      setError(mensajeDe(err));
    } finally {
      setFinalizando(false);
    }
  }

  return (
    <div className="vista juego">
      <div className="vista-encabezado juego-encabezado">
        <div>
          <p className="texto-suave">
            Capítulo {capitulo.numero} · Escena {indiceEscena + 1} de {capitulo.escenas.length}
          </p>
          <h1>{capitulo.titulo}</h1>
        </div>
        <Button variante="secundario" onClick={() => alVolver(capitulo.storylineId)}>
          Salir
        </Button>
      </div>

      <BarraEstado estado={estado} />

      {/* Mostrar escena: texto con imagen, video o audio */}
      <Card className="escena">
        {escena.imagenUrl && (
          <img className="escena-imagen" src={escena.imagenUrl} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />
        )}
        {escena.videoUrl && <video className="escena-video" src={escena.videoUrl} controls />}
        <p className={escena.tipo === 'dialogo' ? 'escena-dialogo' : 'escena-narracion'}>{escena.texto}</p>
        {escena.audioUrl && <audio controls src={escena.audioUrl} />}
      </Card>

      {/* ¿Tiene actividad? */}
      {actividad && (
        <Card titulo={`Actividad ${indiceActividad + 1} de ${escena.actividades.length}`} className="tarjeta-actividad">
          <span className="juego-chip juego-chip-xp">+{actividad.xp} XP</span>
          <Actividad
            key={`${actividad.id}-${intentoLocal}`}
            actividad={actividad}
            enviando={enviando}
            bloqueada={Boolean(resultado)}
            alResponder={responder}
          />

          {/* ¿Usar pista? */}
          {!resultado && (
            <div className="pista">
              {pistas[actividad.id] ? (
                <Alert tipo="info">💡 {pistas[actividad.id]}</Alert>
              ) : (
                <Button variante="secundario" onClick={pedirPista}>
                  💡 Pedir pista ({actividad.costoPista} monedas)
                </Button>
              )}
              {errorPista && <Alert tipo="error">{errorPista}</Alert>}
            </div>
          )}

          {/* Corrección al instante */}
          {resultado && (
            <div className={`correccion ${resultado.intento.esCorrecta ? 'correccion-bien' : 'correccion-mal'}`} role="status">
              <strong>{resultado.intento.esCorrecta ? '¡Correcto!' : 'No es correcto.'}</strong>
              {resultado.xpGanada > 0 && <span className="juego-chip juego-chip-xp">+{resultado.xpGanada} XP</span>}
              {!resultado.intento.esCorrecta && (
                <p>
                  Respuesta correcta: <strong>{textoRespuesta(actividad, resultado.respuestaCorrecta)}</strong>
                </p>
              )}
              <p>{resultado.explicacion}</p>
              {!resultado.cuentaParaPuntaje && <p className="texto-suave">Solo el primer intento cuenta para el puntaje.</p>}
              <Button onClick={continuar}>{resultado.intento.esCorrecta ? 'Continuar' : 'Intentar de nuevo'}</Button>
            </div>
          )}
        </Card>
      )}

      {/* ¿Quedan escenas? */}
      {escenaTerminada && (
        <div className="juego-acciones">
          {esUltimaEscena ? (
            <Button grande onClick={finalizar} cargando={finalizando}>
              Terminar capítulo
            </Button>
          ) : (
            <Button grande onClick={siguienteEscena}>
              Siguiente escena
            </Button>
          )}
        </div>
      )}
    </div>
  );
}