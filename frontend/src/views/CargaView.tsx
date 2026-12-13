// Carga de contenido (administrador): subir una storyline desde un JSON y publicarla
// Usa los endpoints de capitulos: POST /admin/storylines y PATCH /admin/storylines/{id}
import { useState, type ChangeEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card } from '../components/ui';
import type { Navegar } from '../tipos';
import './catalogo.css';

type Props = { navegar: Navegar };

type StorylineCreada = {
  id: string;
  titulo: string;
  tema: string;
  nivelMCER: string;
  publicada: boolean;
  totalCapitulos?: number;
  capitulos?: { id: string; numero: number; titulo: string }[];
};

type Problema = { campo?: string; texto: string };

// El servidor (express.json) rechaza cuerpos de más de 100 KB
const LIMITE_BYTES = 100 * 1024;

const bytesDe = (texto: string) => new Blob([texto]).size;

// Convierte el error de la API en una lista de problemas con el campo que falló
function problemasDe(err: unknown): Problema[] {
  if (!(err instanceof ApiError)) return [{ texto: 'Ocurrió un error inesperado.' }];
  if (err.status === 413 || err.status === 500)
    return [{ texto: err.status === 413 ? 'El JSON es demasiado grande.' : 'El servidor no pudo procesar el JSON. Revisa que no pese más de 100 KB.' }];
  if (err.status === 409 && /título/i.test(err.message)) return [{ campo: 'titulo', texto: 'Ya existe una storyline con ese título. Cámbialo en el JSON e inténtalo de nuevo.' }];
  if (err.detalles?.length) return err.detalles.map((d) => ({ campo: d.campo, texto: d.mensaje }));
  return [{ texto: err.message }];
}

// Un JSON mal escrito: dice en qué línea y columna está el problema, si el navegador lo informa
function errorDeJson(texto: string, err: unknown): string {
  const m = /position (\d+)/.exec(err instanceof Error ? err.message : '');
  if (!m) return 'El contenido no es un JSON válido.';
  const antes = texto.slice(0, Number(m[1]));
  const linea = antes.split('\n').length;
  const columna = antes.length - antes.lastIndexOf('\n');
  return `El contenido no es un JSON válido (revisa la línea ${linea}, columna ${columna}).`;
}

const EJEMPLO = {
  titulo: 'Mi storyline de prueba',
  tema: 'Viajes',
  nivelMCER: 'A1',
  descripcion: 'Una historia corta.',
  portadaUrl: null,
  personajes: [{ nombre: 'Maya', descripcion: 'Guía del viaje', avatarUrl: null }],
  capitulos: [
    {
      numero: 1,
      titulo: 'Arrival',
      puntajeMinimo: 60,
      escenas: [
        {
          orden: 1,
          tipo: 'dialogo',
          texto: "Maya: Welcome! This is your hotel.",
          personaje: 'Maya',
          imagenUrl: null,
          audioUrl: null,
          actividades: [
            {
              tipo: 'vocabulario',
              enunciado: "What does 'hotel' mean?",
              audioUrl: null,
              opciones: [
                { clave: 'a', texto: 'hotel' },
                { clave: 'b', texto: 'playa' },
              ],
              respuestaCorrecta: 'a',
              explicacion: "'Hotel' es un lugar para hospedarse.",
              pista: 'Es donde duermes de viaje.',
              costoPista: 5,
              xp: 10,
            },
          ],
        },
      ],
    },
  ],
};

export default function CargaView({ navegar }: Props) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'exito'; texto: string; problemas?: Problema[] } | null>(null);
  const [creada, setCreada] = useState<StorylineCreada | null>(null);

  const peso = bytesDe(texto);
  const muyGrande = peso > LIMITE_BYTES;

  function alElegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    setAviso(null);
    if (!/\.json$/i.test(archivo.name) && archivo.type !== 'application/json') {
      setAviso({ tipo: 'error', texto: 'El archivo debe ser un .json.' });
      e.target.value = '';
      return;
    }
    if (archivo.size > LIMITE_BYTES) {
      setAviso({ tipo: 'error', texto: `El archivo pesa ${Math.ceil(archivo.size / 1024)} KB y el máximo es 100 KB.` });
      e.target.value = '';
      return;
    }
    archivo.text().then(setTexto).catch(() => setAviso({ tipo: 'error', texto: 'No se pudo leer el archivo.' }));
  }

  function limpiar() {
    setTexto('');
    setAviso(null);
    setCreada(null);
  }

  async function cargar() {
    setAviso(null);
    setCreada(null);
    let body: unknown;
    try {
      body = JSON.parse(texto);
    } catch (err) {
      setAviso({ tipo: 'error', texto: errorDeJson(texto, err) });
      return;
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      setAviso({ tipo: 'error', texto: 'El JSON debe ser un objeto con titulo, tema, nivelMCER y capitulos.' });
      return;
    }
    setEnviando(true);
    try {
      const s = await api<StorylineCreada>('/admin/storylines', { method: 'POST', body });
      setCreada(s);
      setAviso({ tipo: 'exito', texto: 'Storyline cargada como borrador. Revísala y publícala.' });
    } catch (err) {
      const problemas = problemasDe(err);
      setAviso({
        tipo: 'error',
        texto: problemas.length > 1 || problemas[0].campo ? `No se pudo cargar: hay ${problemas.length === 1 ? 'un problema' : `${problemas.length} problemas`} en el JSON.` : problemas[0].texto,
        problemas: problemas.length > 1 || problemas[0].campo ? problemas : undefined,
      });
    } finally {
      setEnviando(false);
    }
  }

  async function publicar() {
    if (!creada) return;
    setAviso(null);
    setPublicando(true);
    try {
      const s = await api<StorylineCreada>(`/admin/storylines/${creada.id}`, { method: 'PATCH', body: { publicada: true } });
      setCreada(s);
      setAviso({ tipo: 'exito', texto: 'Storyline publicada: ya aparece en el catálogo.' });
    } catch (err) {
      // 409: hay capítulos sin escenas
      setAviso({ tipo: 'error', texto: err instanceof ApiError ? err.mensajeCompleto() : 'No se pudo publicar la storyline.' });
    } finally {
      setPublicando(false);
    }
  }

  return (
    <div className="vista">
      <div className="vista-encabezado">
        <h1>Carga de contenido</h1>
        <p className="texto-suave">Sube una storyline completa en JSON (personajes, capítulos, escenas y actividades) y publícala.</p>
      </div>

      <div className="rejilla-2">
        <Card titulo="1. Cargar storyline">
          <div className="formulario">
            <div className="campo">
              <label htmlFor="archivo-json">Archivo .json (máximo 100 KB)</label>
              <input id="archivo-json" type="file" accept="application/json,.json" onChange={alElegirArchivo} />
            </div>
            <div className="campo">
              <label htmlFor="texto-json">O pega el JSON</label>
              <textarea
                id="texto-json"
                className="area-json"
                rows={14}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                spellCheck={false}
                aria-invalid={muyGrande}
                placeholder='{ "titulo": "...", "capitulos": [ ... ] }'
              />
              {muyGrande && <span className="campo-error">El JSON pesa {Math.ceil(peso / 1024)} KB y el máximo es 100 KB.</span>}
            </div>
            <div className="acciones-fila">
              <Button variante="secundario" onClick={() => { setTexto(JSON.stringify(EJEMPLO, null, 2)); setAviso(null); }}>
                Usar ejemplo
              </Button>
              <Button variante="secundario" onClick={limpiar} disabled={!texto && !aviso && !creada}>
                Limpiar
              </Button>
              <Button onClick={cargar} cargando={enviando} disabled={!texto.trim() || muyGrande}>
                Cargar storyline
              </Button>
            </div>
          </div>
        </Card>

        <Card titulo="2. Revisar y publicar">
          {aviso && (
            <Alert tipo={aviso.tipo}>
              {aviso.texto}
              {aviso.problemas && (
                <ul className="lista-problemas">
                  {aviso.problemas.map((p, i) => (
                    <li key={i}>
                      {p.campo && <code>{p.campo}</code>} {p.texto}
                    </li>
                  ))}
                </ul>
              )}
            </Alert>
          )}
          {!creada ? (
            !aviso && <p className="texto-suave">Cuando cargues una storyline aparecerá aquí.</p>
          ) : (
            <div className="formulario" style={{ marginTop: '0.75rem' }}>
              <p>
                <strong>{creada.titulo}</strong>
                <br />
                <span className="texto-suave">
                  {creada.tema} · {creada.nivelMCER} · {creada.capitulos?.length ?? creada.totalCapitulos ?? 0} capítulos
                </span>
              </p>
              {creada.capitulos && creada.capitulos.length > 0 && (
                <ol className="lista-cap-carga">
                  {creada.capitulos.map((c) => (
                    <li key={c.id}>{c.titulo}</li>
                  ))}
                </ol>
              )}
              <p>
                Estado:{' '}
                <span className={`etiqueta ${creada.publicada ? 'etiqueta-completado' : 'etiqueta-disponible'}`}>
                  {creada.publicada ? 'Publicada' : 'Borrador'}
                </span>
              </p>
              {!creada.publicada && (
                <Button onClick={publicar} cargando={publicando}>
                  Publicar
                </Button>
              )}
              {creada.publicada && (
                <Button variante="secundario" onClick={() => navegar('storyline', { storylineId: creada.id })}>
                  Ver como la ve un estudiante
                </Button>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
