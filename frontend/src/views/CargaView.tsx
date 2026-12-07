// Carga de contenido (Integrante 4, administrador): subir una storyline desde un JSON y publicarla
// Usa los endpoints de capitulos (Integrante 2): POST /admin/storylines y PATCH /admin/storylines/{id}
import { useState, type ChangeEvent } from 'react';
import { api, ApiError } from '../api';
import { Alert, Button, Card } from '../components/ui';
import type { Navegar } from '../tipos';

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

const mensajeDe = (err: unknown) => (err instanceof ApiError ? err.mensajeCompleto() : 'Ocurrió un error inesperado.');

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

export default function CargaView(_: Props) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: 'error' | 'exito'; texto: string } | null>(null);
  const [creada, setCreada] = useState<StorylineCreada | null>(null);

  function alElegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    archivo.text().then(setTexto);
    setMensaje(null);
  }

  async function cargar() {
    setMensaje(null);
    setCreada(null);
    let body: unknown;
    try {
      body = JSON.parse(texto);
    } catch {
      setMensaje({ tipo: 'error', texto: 'El contenido no es un JSON válido.' });
      return;
    }
    setEnviando(true);
    try {
      const s = await api<StorylineCreada>('/admin/storylines', { method: 'POST', body });
      setCreada(s);
      setMensaje({ tipo: 'exito', texto: 'Storyline cargada como borrador. Revísala y publícala.' });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
    } finally {
      setEnviando(false);
    }
  }

  async function publicar() {
    if (!creada) return;
    setMensaje(null);
    setPublicando(true);
    try {
      const s = await api<StorylineCreada>(`/admin/storylines/${creada.id}`, { method: 'PATCH', body: { publicada: true } });
      setCreada(s);
      setMensaje({ tipo: 'exito', texto: 'Storyline publicada: ya aparece en el catálogo.' });
    } catch (err) {
      // 409: hay capítulos sin escenas
      setMensaje({ tipo: 'error', texto: mensajeDe(err) });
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
              <label htmlFor="archivo-json">Archivo .json</label>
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
                placeholder='{ "titulo": "...", "capitulos": [ ... ] }'
              />
            </div>
            <div className="acciones-fila">
              <Button variante="secundario" onClick={() => setTexto(JSON.stringify(EJEMPLO, null, 2))}>
                Usar ejemplo
              </Button>
              <Button onClick={cargar} cargando={enviando} disabled={!texto.trim()}>
                Cargar storyline
              </Button>
            </div>
          </div>
        </Card>

        <Card titulo="2. Revisar y publicar">
          {mensaje && <Alert tipo={mensaje.tipo}>{mensaje.texto}</Alert>}
          {!creada ? (
            <p className="texto-suave">Cuando cargues una storyline aparecerá aquí.</p>
          ) : (
            <div className="formulario">
              <p>
                <strong>{creada.titulo}</strong>
                <br />
                <span className="texto-suave">
                  {creada.tema} · {creada.nivelMCER} · {creada.capitulos?.length ?? creada.totalCapitulos ?? 0} capítulos
                </span>
              </p>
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
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
