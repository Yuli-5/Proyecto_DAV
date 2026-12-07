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