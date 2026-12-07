// Repository de capitulos: solo SQL, sin reglas de negocio
import { pool } from '../../db.js';

// ---------------------------------------------------------------------
// Catálogo
// ---------------------------------------------------------------------

export type FiltrosCatalogo = {
  nivelMCER: string | null;
  tema: string | null;
  nivelEstudiante: string | null; // para marcar las recomendadas
  limite: number;
  desplazamiento: number;
};

const FILTRO = `s.publicada = TRUE
        AND ($1::text IS NULL OR s.nivel_mcer = $1)
        AND ($2::text IS NULL OR LOWER(s.tema) = LOWER($2))`;

// Storylines publicadas ("StorylineResumen"); las del nivel del estudiante van primero
export async function listarStorylinesPublicadas(f: FiltrosCatalogo) {
  const { rows } = await pool.query(
    `SELECT s.id, s.titulo, s.tema, s.nivel_mcer AS "nivelMCER", s.descripcion,
            s.portada_url AS "portadaUrl", s.publicada,
            (SELECT COUNT(*)::int FROM capitulos c WHERE c.storyline_id = s.id) AS "totalCapitulos",
            COALESCE(s.nivel_mcer = $3::text, FALSE) AS recomendada
       FROM storylines s
      WHERE ${FILTRO}
      ORDER BY recomendada DESC, s.titulo
      LIMIT $4 OFFSET $5`,
    [f.nivelMCER, f.tema, f.nivelEstudiante, f.limite, f.desplazamiento],
  );
  return rows;
}

export async function contarStorylinesPublicadas(nivelMCER: string | null, tema: string | null) {
  const { rows } = await pool.query(`SELECT COUNT(*)::int AS total FROM storylines s WHERE ${FILTRO}`, [nivelMCER, tema]);
  return rows[0].total as number;
}

// TEMPORAL: cuando I1 tenga usuarios.obtenerBasico(usuarioId), cambiar esto por esa función
export async function nivelDelEstudiante(usuarioId: string) {
  const { rows } = await pool.query('SELECT nivel_mcer FROM estudiantes WHERE id = $1', [usuarioId]);
  return (rows[0]?.nivel_mcer ?? null) as string | null;
}

// ---------------------------------------------------------------------
// Lectura de una storyline y de un capítulo
// ---------------------------------------------------------------------

// Storyline con sus personajes y capítulos en orden (null si no existe).
// Con soloPublicada, una storyline en borrador cuenta como inexistente (RN-09).
export async function obtenerStoryline(storylineId: string, soloPublicada: boolean) {
  const { rows } = await pool.query(
    `SELECT s.id, s.titulo, s.tema, s.nivel_mcer AS "nivelMCER", s.descripcion,
            s.portada_url AS "portadaUrl", s.publicada,
            (SELECT COUNT(*)::int FROM capitulos c WHERE c.storyline_id = s.id) AS "totalCapitulos"
       FROM storylines s
      WHERE s.id = $1 AND (s.publicada = TRUE OR NOT $2::boolean)`,
    [storylineId, soloPublicada],
  );
  if (!rows[0]) return null;

  const personajes = await pool.query(
    `SELECT id, nombre, descripcion, avatar_url AS "avatarUrl"
       FROM personajes WHERE storyline_id = $1 ORDER BY nombre`,
    [storylineId],
  );
  const capitulos = await pool.query(
    `SELECT id, numero, titulo, puntaje_minimo AS "puntajeMinimo"
       FROM capitulos WHERE storyline_id = $1 ORDER BY numero`,
    [storylineId],
  );
  return { ...rows[0], personajes: personajes.rows, capitulos: capitulos.rows };
}

// Un capítulo de una storyline publicada (null si no existe o la storyline no está publicada, RN-09)
export async function obtenerCapituloPublicado(capituloId: string) {
  const { rows } = await pool.query(
    `SELECT c.id, c.storyline_id AS "storylineId", c.numero, c.titulo, c.puntaje_minimo AS "puntajeMinimo"
       FROM capitulos c
       JOIN storylines s ON s.id = c.storyline_id
      WHERE c.id = $1 AND s.publicada = TRUE`,
    [capituloId],
  );
  return rows[0] ?? null;
}

// Ids de los capítulos de una storyline, en orden (sirve para calcular qué capítulos están bloqueados)
export async function idsCapitulosDeStoryline(storylineId: string) {
  const { rows } = await pool.query('SELECT id FROM capitulos WHERE storyline_id = $1 ORDER BY numero', [storylineId]);
  return rows.map((r) => r.id as string);
}

// Escenas en orden con sus actividades. NUNCA se seleccionan respuesta_correcta, explicacion ni pista:
// esos datos solo salen al responder (explicación) o al pedir la pista pagando monedas (RN-04).
export async function escenasConActividades(capituloId: string) {
  const { rows } = await pool.query(
    `SELECT e.id, e.orden, e.tipo, e.texto, e.personaje_id AS "personajeId",
            e.imagen_url AS "imagenUrl", e.audio_url AS "audioUrl",
            COALESCE((
              SELECT json_agg(json_build_object(
                       'id', a.id, 'tipo', a.tipo, 'enunciado', a.enunciado, 'opciones', a.opciones,
                       'audioUrl', a.audio_url, 'costoPista', a.costo_pista, 'xp', a.xp
                     ) ORDER BY a.orden, a.id)
                FROM actividades a WHERE a.escena_id = e.id
            ), '[]'::json) AS actividades
       FROM escenas e
      WHERE e.capitulo_id = $1
      ORDER BY e.orden`,
    [capituloId],
  );
  return rows;
}

// Datos mínimos de un capítulo para otros módulos (grupos): título y si ya está publicado
export async function resumenCapitulo(capituloId: string) {
  const { rows } = await pool.query(
    `SELECT c.id, c.numero, c.titulo, c.storyline_id AS "storylineId",
            s.titulo AS "storylineTitulo", s.publicada AS publicado
       FROM capitulos c
       JOIN storylines s ON s.id = c.storyline_id
      WHERE c.id = $1`,
    [capituloId],
  );
  return rows[0] ?? null;
}

// ---------------------------------------------------------------------
// Carga y publicación de contenido (administrador)
// ---------------------------------------------------------------------

export type ActividadNueva = {
  tipo: string;
  enunciado: string;
  audioUrl: string | null;
  opciones: { clave: string; texto: string }[] | null;
  respuestaCorrecta: string | string[];
  explicacion: string | null;
  pista: string | null;
  costoPista: number;
  xp: number;
};
export type EscenaNueva = {
  orden: number;
  tipo: string;
  texto: string;
  imagenUrl: string | null;
  audioUrl: string | null;
  personaje: string | null;
  actividades: ActividadNueva[];
};
export type CapituloNuevo = { numero: number; titulo: string; puntajeMinimo: number; escenas: EscenaNueva[] };
export type StorylineNueva = {
  titulo: string;
  tema: string;
  nivelMCER: string;
  descripcion: string | null;
  portadaUrl: string | null;
  personajes: { nombre: string; descripcion: string | null; avatarUrl: string | null }[];
  capitulos: CapituloNuevo[];
};

export async function existeTitulo(titulo: string, exceptoId?: string) {
  const { rowCount } = await pool.query(
    'SELECT 1 FROM storylines WHERE LOWER(titulo) = LOWER($1) AND ($2::uuid IS NULL OR id <> $2)',
    [titulo, exceptoId ?? null],
  );
  return Boolean(rowCount);
}

// Guarda la storyline completa en UNA transacción: si algo falla, no queda nada a medias.
export async function crearStorylineCompleta(s: StorylineNueva) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO storylines (titulo, tema, nivel_mcer, descripcion, portada_url)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [s.titulo, s.tema, s.nivelMCER, s.descripcion, s.portadaUrl],
    );
    const storylineId = rows[0].id as string;

    const personajeId = new Map<string, string>();
    for (const p of s.personajes) {
      const r = await client.query(
        'INSERT INTO personajes (storyline_id, nombre, descripcion, avatar_url) VALUES ($1, $2, $3, $4) RETURNING id',
        [storylineId, p.nombre, p.descripcion, p.avatarUrl],
      );
      personajeId.set(p.nombre, r.rows[0].id);
    }

    for (const c of s.capitulos) {
      const cap = await client.query(
        'INSERT INTO capitulos (storyline_id, numero, titulo, puntaje_minimo) VALUES ($1, $2, $3, $4) RETURNING id',
        [storylineId, c.numero, c.titulo, c.puntajeMinimo],
      );
      for (const e of c.escenas) {
        const esc = await client.query(
          `INSERT INTO escenas (capitulo_id, orden, tipo, texto, personaje_id, imagen_url, audio_url)
           VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
          [cap.rows[0].id, e.orden, e.tipo, e.texto, e.personaje ? personajeId.get(e.personaje) : null, e.imagenUrl, e.audioUrl],
        );
        for (const [i, a] of e.actividades.entries()) {
          await client.query(
            `INSERT INTO actividades (escena_id, orden, tipo, enunciado, audio_url, opciones, respuesta_correcta, explicacion, pista, costo_pista, xp)
             VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11)`,
            [
              esc.rows[0].id, i + 1, a.tipo, a.enunciado, a.audioUrl,
              a.opciones ? JSON.stringify(a.opciones) : null,
              JSON.stringify(a.respuestaCorrecta),
              a.explicacion, a.pista, a.costoPista, a.xp,
            ],
          );
        }
      }
    }
    await client.query('COMMIT');
    return storylineId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Las columnas se eligen de esta lista, nunca de lo que mande el cliente
const COLUMNAS_EDITABLES: Record<string, string> = {
  titulo: 'titulo',
  tema: 'tema',
  nivelMCER: 'nivel_mcer',
  descripcion: 'descripcion',
  portadaUrl: 'portada_url',
  publicada: 'publicada',
};

export async function actualizarStoryline(storylineId: string, cambios: Record<string, unknown>) {
  const valores: unknown[] = [storylineId];
  const sets: string[] = [];
  for (const [campo, columna] of Object.entries(COLUMNAS_EDITABLES)) {
    if (campo in cambios) {
      valores.push(cambios[campo]);
      sets.push(`${columna} = $${valores.length}`);
    }
  }
  await pool.query(`UPDATE storylines SET ${sets.join(', ')} WHERE id = $1`, valores);
}

export async function contarCapitulosSinEscenas(storylineId: string) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total FROM capitulos c
      WHERE c.storyline_id = $1 AND NOT EXISTS (SELECT 1 FROM escenas e WHERE e.capitulo_id = c.id)`,
    [storylineId],
  );
  return rows[0].total as number;
}