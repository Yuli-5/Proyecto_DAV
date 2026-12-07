// Repository de nivelacion: solo SQL, sin reglas de negocio
import { pool } from '../../db.js';

const COLUMNAS_PRUEBA = `id, fecha, estado, puntaje, nivel_asignado AS "nivelAsignado"`;

export async function pruebaEnCurso(estudianteId: string) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_PRUEBA} FROM pruebas_nivel
      WHERE estudiante_id = $1 AND estado = 'en_curso' ORDER BY fecha DESC LIMIT 1`,
    [estudianteId],
  );
  return rows[0] ?? null;
}

export async function crearPrueba(estudianteId: string) {
  const { rows } = await pool.query(
    `INSERT INTO pruebas_nivel (estudiante_id) VALUES ($1) RETURNING ${COLUMNAS_PRUEBA}`,
    [estudianteId],
  );
  return rows[0];
}

// Una prueba con el id de su dueño (para revisar que sea del estudiante que la envía)
export async function obtenerPrueba(pruebaId: string) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_PRUEBA}, estudiante_id AS "estudianteId" FROM pruebas_nivel WHERE id = $1`,
    [pruebaId],
  );
  return rows[0] ?? null;
}

// Preguntas tal como las ve el estudiante: NUNCA incluyen respuesta_correcta ("PreguntaNivel")
export async function preguntasParaResponder() {
  const { rows } = await pool.query(
    `SELECT id, tipo, enunciado, contexto, audio_url AS "audioUrl", opciones
       FROM preguntas_nivel ORDER BY nivel_mcer, id`,
  );
  return rows;
}

// Banco completo con la respuesta correcta, solo para calificar
export async function preguntasParaCalificar() {
  const { rows } = await pool.query(
    `SELECT id, nivel_mcer AS "nivelMCER", respuesta_correcta AS "respuestaCorrecta" FROM preguntas_nivel`,
  );
  return rows as { id: string; nivelMCER: string; respuestaCorrecta: string | string[] }[];
}

// Solo completa la prueba si sigue en curso: evita calificar dos veces si llegan dos envíos a la vez
export async function completarPrueba(pruebaId: string, puntaje: number, nivel: string) {
  const { rows } = await pool.query(
    `UPDATE pruebas_nivel SET estado = 'completada', puntaje = $2, nivel_asignado = $3
      WHERE id = $1 AND estado = 'en_curso' RETURNING ${COLUMNAS_PRUEBA}`,
    [pruebaId, puntaje, nivel],
  );
  return rows[0] ?? null;
}

// TEMPORAL: cuando I1 tenga usuarios.guardarNivel(estudianteId, nivel), cambiar esto por esa función
export async function guardarNivelEstudiante(estudianteId: string, nivel: string) {
  await pool.query('UPDATE estudiantes SET nivel_mcer = $2 WHERE id = $1', [estudianteId, nivel]);
}