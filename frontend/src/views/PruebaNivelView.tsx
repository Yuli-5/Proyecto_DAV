import { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card, Input } from '../components/ui';
import TarjetaStoryline from '../components/TarjetaStoryline';
import type { Navegar } from '../tipos';
import type { PreguntaNivel, PruebaNivel } from '../tiposCatalogo';
import './catalogo.css';

type Props = { navegar: Navegar };

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

export default function PruebaNivelView({ navegar }: Props) {
  const [prueba, setPrueba] = useState<PruebaNivel | null>(null);
  const [resultado, setResultado] = useState<PruebaNivel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [empezada, setEmpezada] = useState(false);
  const [actual, setActual] = useState(0);
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [yaEnviada, setYaEnviada] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const [nivelActual, setNivelActual] = useState<string | null>(null);

  // Si el estudiante ya hizo la prueba antes, se le recuerda su nivel (no es necesario para jugar: si falla, se ignora)
  useEffect(() => {
    api<{ nivelMCER?: string | null }>('/usuarios/me')
      .then((u) => setNivelActual(u.nivelMCER ?? null))
      .catch(() => undefined);
  }, []);

  // Crea la prueba, o recupera la que ya estaba en curso
  function cargar() {
    setError(null);
    setPrueba(null);
    setResultado(null);
    setEmpezada(false);
    setActual(0);
    setRespuestas({});
    api<PruebaNivel>('/pruebas-nivel', { method: 'POST' })
      .then(setPrueba)
      .catch((err) => setError(mensajeDe(err)));
  }
  useEffect(cargar, []);

  // Al cambiar de pregunta, el foco va al enunciado para quien usa teclado o lector de pantalla
  useEffect(() => {
    if (empezada) titulo.current?.focus();
  }, [actual, empezada]);

  async function enviar() {
    if (!prueba) return;
    const lista = Object.entries(respuestas)
      .filter(([, r]) => r.trim() !== '')
      .map(([preguntaId, respuesta]) => ({ preguntaId, respuesta: respuesta.trim() }));
    if (lista.length === 0) return setError('Responde al menos una pregunta para calcular tu nivel.');

    setError(null);
    setYaEnviada(false);
    setEnviando(true);
    try {
      setResultado(await api<PruebaNivel>(`/pruebas-nivel/${prueba.id}/respuestas`, { method: 'POST', body: { respuestas: lista } }));
    } catch (err) {
      // 409: esa prueba ya se había enviado (p. ej. en otra pestaña)
      setYaEnviada(err instanceof ApiError && err.status === 409);
      setError(mensajeDe(err));
    } finally {
      setEnviando(false);
    }
  }

  // ---- Resultado ----
  if (resultado) {
    const recomendadas = resultado.storylinesRecomendadas ?? [];
    return (
      <div className="vista prueba">
        <Card className="resultado">
          <p className="texto-suave">Tu nivel de inglés es</p>
          <p className="resultado-nivel">{resultado.nivelAsignado}</p>
          <p style={{ fontWeight: 700 }}>Acertaste el {resultado.puntaje}% de las preguntas</p>
        </Card>

        <section aria-labelledby="titulo-recomendadas">
          <h2 id="titulo-recomendadas">Historias para tu nivel</h2>
          {recomendadas.length === 0 ? (
            <p className="texto-suave">Todavía no hay historias publicadas de tu nivel. Mira el catálogo completo.</p>
          ) : (
            <div className="rejilla-storylines">
              {recomendadas.map((s) => (
                <TarjetaStoryline key={s.id} storyline={{ ...s, recomendada: true }} alAbrir={(storylineId) => navegar('storyline', { storylineId })} />
              ))}
            </div>
          )}
        </section>

        <div className="acciones-fila">
          <Button onClick={() => navegar('catalogo')}>Ver todo el catálogo</Button>
          <Button variante="secundario" onClick={cargar}>
            Repetir la prueba
          </Button>
        </div>
      </div>
    );
  }

  // ---- Cargando o con error antes de tener la prueba ----
  if (!prueba) {
    return error ? (
      <div className="vista prueba">
        <Alert tipo="error">{error}</Alert>
        <Button variante="secundario" onClick={cargar} style={{ alignSelf: 'flex-start' }}>
          Intentar de nuevo
        </Button>
      </div>
    ) : (
      <p className="cargando">Preparando tu prueba...</p>
    );
  }

  const preguntas = prueba.preguntas ?? [];

  if (preguntas.length === 0) {
    return (
      <div className="vista prueba">
        <div className="vista-encabezado">
          <h1>Prueba de nivel</h1>
        </div>
        <Alert tipo="info">La prueba de nivel todavía no tiene preguntas. Mientras tanto puedes explorar el catálogo.</Alert>
        <Button onClick={() => navegar('catalogo')} style={{ alignSelf: 'flex-start' }}>
          Ir al catálogo
        </Button>
      </div>
    );
  }

  // ---- Pantalla de inicio ----
  if (!empezada) {
    return (
      <div className="vista prueba">
        <div className="vista-encabezado">
          <h1>Prueba de nivel</h1>
          <p className="texto-suave">Responde {preguntas.length} preguntas y te recomendamos historias para tu nivel.</p>
          {nivelActual && <p style={{ fontWeight: 700 }}>Tu nivel actual es {nivelActual}. Puedes repetir la prueba cuando quieras.</p>}
        </div>
        <Card>
          <p style={{ marginTop: 0 }}>Puedes volver a una pregunta anterior y cambiar tu respuesta. Las preguntas que dejes en blanco cuentan como incorrectas.</p>
          <Button grande onClick={() => setEmpezada(true)} disabled={preguntas.length === 0}>
            Empezar prueba
          </Button>
        </Card>
      </div>
    );
  }

  // ---- Pregunta actual ----
  const pregunta = preguntas[actual];
  const esUltima = actual === preguntas.length - 1;
  const sinResponder = preguntas.filter((p) => !respuestas[p.id]?.trim()).length;
  const poner = (valor: string) => setRespuestas((previas) => ({ ...previas, [pregunta.id]: valor }));

  return (
    <div className="vista prueba">
      <div>
        <p className="texto-suave" style={{ marginBottom: '0.5rem' }}>
          Pregunta {actual + 1} de {preguntas.length}
        </p>
        <div className="progreso-barra" role="progressbar" aria-label="Avance de la prueba" aria-valuemin={0} aria-valuemax={preguntas.length} aria-valuenow={actual + 1}>
          <span style={{ width: `${((actual + 1) / preguntas.length) * 100}%` }} />
        </div>
      </div>

      <Card className="pregunta">
        <h2 ref={titulo} tabIndex={-1}>
          {pregunta.enunciado}
        </h2>
        {pregunta.contexto && <p className="pregunta-contexto">{pregunta.contexto}</p>}
        {pregunta.audioUrl && <audio controls src={pregunta.audioUrl} />}
        <CampoRespuesta pregunta={pregunta} valor={respuestas[pregunta.id] ?? ''} alCambiar={poner} />
      </Card>

      {error && <Alert tipo="error">{error}</Alert>}
      {yaEnviada && (
        <Button variante="secundario" onClick={cargar} style={{ alignSelf: 'flex-start' }}>
          Empezar una prueba nueva
        </Button>
      )}
      {esUltima && sinResponder > 0 && (
        <Alert tipo="info">
          Te {sinResponder === 1 ? 'falta 1 pregunta' : `faltan ${sinResponder} preguntas`} por responder. Si las dejas en blanco, cuentan como incorrectas.
        </Alert>
      )}

      <div className="prueba-acciones">
        <Button variante="secundario" disabled={actual === 0 || enviando} onClick={() => setActual(actual - 1)}>
          Anterior
        </Button>
        {esUltima ? (
          <Button cargando={enviando} onClick={enviar}>
            Ver mi nivel
          </Button>
        ) : (
          <Button onClick={() => setActual(actual + 1)}>{respuestas[pregunta.id]?.trim() ? 'Siguiente' : 'Omitir'}</Button>
        )}
      </div>
    </div>
  );
}

// Opción única si la pregunta trae opciones; si no, una caja de texto
function CampoRespuesta({ pregunta, valor, alCambiar }: { pregunta: PreguntaNivel; valor: string; alCambiar: (v: string) => void }) {
  if (pregunta.opciones && pregunta.opciones.length > 0) {
    return (
      <fieldset className="opciones">
        <legend className="sr-only" style={{ position: 'absolute', left: '-9999px' }}>
          Elige una respuesta
        </legend>
        {pregunta.opciones.map((o) => (
          <label key={o.clave} className="opcion">
            <input type="radio" name={`pregunta-${pregunta.id}`} value={o.clave} checked={valor === o.clave} onChange={() => alCambiar(o.clave)} />
            {o.texto}
          </label>
        ))}
      </fieldset>
    );
  }
  return <Input etiqueta="Tu respuesta" value={valor} onChange={(e) => alCambiar(e.target.value)} maxLength={500} autoComplete="off" />;
}
