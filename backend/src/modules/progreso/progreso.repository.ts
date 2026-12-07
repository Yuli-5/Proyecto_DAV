import { pool } from '../../db.js';

export type Fila = Record<string, any>;

export async function leerCapitulo(capituloId: string) {
  const { rows } = await pool.query(
    `SELECT id, storyline_id AS "storylineId", numero, titulo, puntaje_minimo AS "puntajeMinimo"
       FROM capitulos WHERE id = $1`,
    [capituloId],
  );
  return (rows[0] ?? null) as { id: string; storylineId: string; numero: number; titulo: string; puntajeMinimo: number } | null;
}

export async function leerEscenas(capituloId: string) {
  const { rows } = await pool.query(
    `SELECT e.id, e.orden, e.tipo, e.texto, e.personaje_id AS "personajeId", e.imagen_url AS "imagenUrl",
            to_jsonb(e) ->> 'video_url' AS "videoUrl", e.audio_url AS "audioUrl"
       FROM escenas e WHERE e.capitulo_id = $1 ORDER BY e.orden`,
    [capituloId],
  );
  return rows as Fila[];
}

// Actividades de un capítulo, con respuesta correcta, explicación y pista
export async function leerActividades(capituloId: string) {
  const { rows } = await pool.query(
    `SELECT a.id, a.escena_id AS "escenaId", a.tipo, a.enunciado, a.opciones, a.audio_url AS "audioUrl",
            a.costo_pista AS "costoPista", a.xp, a.respuesta_correcta AS "respuestaCorrecta",
            a.explicacion, a.pista
       FROM actividades a JOIN escenas e ON e.id = a.escena_id
      WHERE e.capitulo_id = $1
      ORDER BY e.orden, a.id`,
    [capituloId],
  );
  return rows as Fila[];
}

export async function capituloDeActividad(actividadId: string) {
  const { rows } = await pool.query(
    'SELECT e.capitulo_id FROM actividades a JOIN escenas e ON e.id = a.escena_id WHERE a.id = $1',
    [actividadId],
  );
  return (rows[0]?.capitulo_id ?? null) as string | null;
}

export async function capituloPorNumero(storylineId: string, numero: number) {
  const { rows } = await pool.query('SELECT id FROM capitulos WHERE storyline_id = $1 AND numero = $2', [storylineId, numero]);
  return (rows[0]?.id ?? null) as string | null;
}

// Para el GET /storylines/{storylineId} temporal
export async function leerStoryline(storylineId: string) {
  const { rows } = await pool.query(
    `SELECT id, titulo, tema, nivel_mcer AS "nivelMCER", descripcion, portada_url AS "portadaUrl", publicada,
            (SELECT COUNT(*)::int FROM capitulos c WHERE c.storyline_id = s.id) AS "totalCapitulos"
       FROM storylines s WHERE id = $1 AND publicada = TRUE`,
    [storylineId],
  );
  return (rows[0] ?? null) as Fila | null;
}

export async function leerPersonajes(storylineId: string) {
  const { rows } = await pool.query(
    'SELECT id, nombre, descripcion, avatar_url AS "avatarUrl" FROM personajes WHERE storyline_id = $1 ORDER BY nombre',
    [storylineId],
  );
  return rows;
}

export async function leerCapitulosDeStoryline(storylineId: string) {
  const { rows } = await pool.query(
    `SELECT id, storyline_id AS "storylineId", numero, titulo, puntaje_minimo AS "puntajeMinimo"
       FROM capitulos WHERE storyline_id = $1 ORDER BY numero`,
    [storylineId],
  );
  return rows as { id: string; storylineId: string; numero: number; titulo: string; puntajeMinimo: number }[];
}



export type FilaProgreso = {
  estudiante_id: string;
  capitulo_id: string;
  estado: 'bloqueado' | 'disponible' | 'en_curso' | 'completado';
  escena_actual: number | null;
  partida: number;
  puntaje: number | null;
  estrellas: number | null;
  completado_en: Date | null;
};

export async function leerProgreso(estudianteId: string, capituloId: string) {
  const { rows } = await pool.query('SELECT * FROM progreso_capitulo WHERE estudiante_id = $1 AND capitulo_id = $2', [
    estudianteId,
    capituloId,
  ]);
  return (rows[0] ?? null) as FilaProgreso | null;
}

export async function leerProgresos(estudianteIds: string[], capituloIds: string[]) {
  const { rows } = await pool.query(
    'SELECT * FROM progreso_capitulo WHERE estudiante_id = ANY($1::uuid[]) AND capitulo_id = ANY($2::uuid[])',
    [estudianteIds, capituloIds],
  );
  return rows as FilaProgreso[];
}

// Nueva partida desde la escena 1 (empezar o repetir)
export async function iniciarPartida(estudianteId: string, capituloId: string) {
  const { rows } = await pool.query(
    `INSERT INTO progreso_capitulo (estudiante_id, capitulo_id, estado, escena_actual, partida, iniciado_en)
     VALUES ($1, $2, 'en_curso', 1, 1, NOW())
     ON CONFLICT (estudiante_id, capitulo_id) DO UPDATE
       SET estado = 'en_curso', escena_actual = 1, partida = progreso_capitulo.partida + 1, iniciado_en = NOW()
     RETURNING *`,
    [estudianteId, capituloId],
  );
  return rows[0] as FilaProgreso;
}

export async function guardarEscena(estudianteId: string, capituloId: string, orden: number) {
  const { rows } = await pool.query(
    `UPDATE progreso_capitulo SET escena_actual = GREATEST(COALESCE(escena_actual, 1), $3)
      WHERE estudiante_id = $1 AND capitulo_id = $2 RETURNING escena_actual`,
    [estudianteId, capituloId, orden],
  );
  return rows[0].escena_actual as number;
}

// Cierra la partida guardando el mejor puntaje y las mejores estrellas
export async function cerrarPartida(estudianteId: string, capituloId: string, aprobado: boolean, puntaje: number, estrellas: number | null) {
  const { rows } = await pool.query(
    `UPDATE progreso_capitulo
        SET estado = CASE WHEN $3 OR completado_en IS NOT NULL THEN 'completado' ELSE 'disponible' END,
            puntaje = GREATEST(COALESCE(puntaje, 0), $4),
            estrellas = CASE WHEN $5::int IS NULL THEN estrellas ELSE GREATEST(COALESCE(estrellas, 0), $5::int) END,
            completado_en = CASE WHEN $3 THEN COALESCE(completado_en, NOW()) ELSE completado_en END,
            tiempo_total_segundos = tiempo_total_segundos + COALESCE(EXTRACT(EPOCH FROM NOW() - iniciado_en)::int, 0)
      WHERE estudiante_id = $1 AND capitulo_id = $2
      RETURNING *`,
    [estudianteId, capituloId, aprobado, puntaje, estrellas],
  );
  return rows[0] as FilaProgreso;
}

export async function desbloquear(estudianteId: string, capituloId: string) {
  await pool.query(
    `INSERT INTO progreso_capitulo (estudiante_id, capitulo_id, estado) VALUES ($1, $2, 'disponible')
     ON CONFLICT (estudiante_id, capitulo_id) DO NOTHING`,
    [estudianteId, capituloId],
  );
}

export async function contarAprobados(estudianteId: string) {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS n FROM progreso_capitulo WHERE estudiante_id = $1 AND completado_en IS NOT NULL',
    [estudianteId],
  );
  return rows[0].n as number;
}

// Intentos previos en esta partida y si ya compró la pista
export async function intentosPrevios(estudianteId: string, actividadId: string, partida: number) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS n,
            EXISTS (SELECT 1 FROM pistas_compradas WHERE estudiante_id = $1 AND actividad_id = $2) AS "usoPista"
       FROM intentos_actividad WHERE estudiante_id = $1 AND actividad_id = $2 AND partida = $3`,
    [estudianteId, actividadId, partida],
  );
  return rows[0] as { n: number; usoPista: boolean };
}

export async function guardarIntento(i: {
  estudianteId: string;
  actividadId: string;
  capituloId: string;
  partida: number;
  respuesta: unknown;
  esCorrecta: boolean;
  usoPista: boolean;
  numeroIntento: number;
}) {
  const { rows } = await pool.query(
    `INSERT INTO intentos_actividad
       (estudiante_id, actividad_id, capitulo_id, partida, respuesta, es_correcta, uso_pista, numero_intento)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, estudiante_id AS "estudianteId", actividad_id AS "actividadId", respuesta,
               es_correcta AS "esCorrecta", uso_pista AS "usoPista", numero_intento AS "numeroIntento", fecha`,
    [i.estudianteId, i.actividadId, i.capituloId, i.partida, JSON.stringify(i.respuesta), i.esCorrecta, i.usoPista, i.numeroIntento],
  );
  return rows[0];
}

// Primeros intentos de la partida(RN-03)
export async function primerosIntentos(estudianteId: string, capituloId: string, partida: number) {
  const { rows } = await pool.query(
    `SELECT actividad_id AS "actividadId", es_correcta AS "esCorrecta",
            EXISTS (SELECT 1 FROM intentos_actividad i2
                     WHERE i2.estudiante_id = i.estudiante_id AND i2.capitulo_id = i.capitulo_id
                       AND i2.partida = i.partida AND i2.uso_pista) AS "usoPistaEnPartida"
       FROM intentos_actividad i
      WHERE estudiante_id = $1 AND capitulo_id = $2 AND partida = $3 AND numero_intento = 1`,
    [estudianteId, capituloId, partida],
  );
  return rows as { actividadId: string; esCorrecta: boolean; usoPistaEnPartida: boolean }[];
}
