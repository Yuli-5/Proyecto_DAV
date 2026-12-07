// Repository de capitulos: solo SQL, sin reglas de negocio
import { pool } from '../../db.js';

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

// Storyline publicada con sus personajes y capítulos en orden (null si no existe o no está publicada, RN-09)
export async function obtenerStorylinePublicada(storylineId: string) {
  const { rows } = await pool.query(
    `SELECT s.id, s.titulo, s.tema, s.nivel_mcer AS "nivelMCER", s.descripcion,
            s.portada_url AS "portadaUrl", s.publicada,
            (SELECT COUNT(*)::int FROM capitulos c WHERE c.storyline_id = s.id) AS "totalCapitulos"
       FROM storylines s
      WHERE s.id = $1 AND s.publicada = TRUE`,
    [storylineId],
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
                     ) ORDER BY a.id)
                FROM actividades a WHERE a.escena_id = e.id
            ), '[]'::json) AS actividades
       FROM escenas e
      WHERE e.capitulo_id = $1
      ORDER BY e.orden`,
    [capituloId],
  );
  return rows;
}