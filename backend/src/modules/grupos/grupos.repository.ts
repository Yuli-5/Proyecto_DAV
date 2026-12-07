// Repository de grupos: solo consultas SQL (grupos, grupo_estudiantes y asignaciones)
import { pool } from '../../db.js';

export type FilaGrupo = {
  id: string;
  nombre: string;
  seccion: string | null;
  codigoInvitacion: string;
  docenteId: string;
  totalEstudiantes: number;
};

export type FilaAsignacion = {
  id: string;
  grupoId: string;
  capituloId: string;
  fechaLimite: Date;
  fechaCreacion: Date;
};

const COLUMNAS_GRUPO = `g.id, g.nombre, g.seccion, g.codigo_invitacion AS "codigoInvitacion", g.docente_id AS "docenteId",
       (SELECT COUNT(*)::int FROM grupo_estudiantes ge WHERE ge.grupo_id = g.id) AS "totalEstudiantes"`;

const COLUMNAS_ASIGNACION = `a.id, a.grupo_id AS "grupoId", a.capitulo_id AS "capituloId",
       a.fecha_limite AS "fechaLimite", a.fecha_creacion AS "fechaCreacion"`;

// ---------------------------------------------------------------------
// Grupos
// ---------------------------------------------------------------------

// Si el código ya existe, PostgreSQL lanza el error 23505 y el service prueba con otro
export async function crearGrupo(docenteId: string, nombre: string, seccion: string | null, codigo: string) {
  const { rows } = await pool.query(
    `INSERT INTO grupos (nombre, seccion, codigo_invitacion, docente_id)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [nombre, seccion, codigo, docenteId],
  );
  return rows[0].id as string;
}

export async function obtenerGrupo(grupoId: string) {
  const { rows } = await pool.query(`SELECT ${COLUMNAS_GRUPO} FROM grupos g WHERE g.id = $1`, [grupoId]);
  return (rows[0] ?? null) as FilaGrupo | null;
}

export async function grupoPorCodigo(codigo: string) {
  const { rows } = await pool.query(`SELECT ${COLUMNAS_GRUPO} FROM grupos g WHERE g.codigo_invitacion = $1`, [codigo]);
  return (rows[0] ?? null) as FilaGrupo | null;
}

export async function listarGruposDeDocente(docenteId: string, limite: number, desplazamiento: number) {
  const [lista, total] = await Promise.all([
    pool.query(
      `SELECT ${COLUMNAS_GRUPO} FROM grupos g
        WHERE g.docente_id = $1
        ORDER BY g.creado_en DESC, g.id LIMIT $2 OFFSET $3`,
      [docenteId, limite, desplazamiento],
    ),
    pool.query('SELECT COUNT(*)::int AS n FROM grupos WHERE docente_id = $1', [docenteId]),
  ]);
  return { filas: lista.rows as FilaGrupo[], total: total.rows[0].n as number };
}

export async function listarGruposDeEstudiante(estudianteId: string, limite: number, desplazamiento: number) {
  const [lista, total] = await Promise.all([
    pool.query(
      `SELECT ${COLUMNAS_GRUPO} FROM grupos g
         JOIN grupo_estudiantes m ON m.grupo_id = g.id
        WHERE m.estudiante_id = $1
        ORDER BY m.unido_en DESC, g.id LIMIT $2 OFFSET $3`,
      [estudianteId, limite, desplazamiento],
    ),
    pool.query('SELECT COUNT(*)::int AS n FROM grupo_estudiantes WHERE estudiante_id = $1', [estudianteId]),
  ]);
  return { filas: lista.rows as FilaGrupo[], total: total.rows[0].n as number };
}

// ---------------------------------------------------------------------
// Miembros
// ---------------------------------------------------------------------

// true si lo agregó; false si ya era miembro
export async function agregarMiembro(grupoId: string, estudianteId: string) {
  const { rowCount } = await pool.query(
    'INSERT INTO grupo_estudiantes (grupo_id, estudiante_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [grupoId, estudianteId],
  );
  return Boolean(rowCount);
}

export async function esMiembro(grupoId: string, estudianteId: string) {
  const { rowCount } = await pool.query('SELECT 1 FROM grupo_estudiantes WHERE grupo_id = $1 AND estudiante_id = $2', [
    grupoId,
    estudianteId,
  ]);
  return Boolean(rowCount);
}

// Todos los estudiantes del grupo (para contar el avance por asignación)
export async function idsDeEstudiantes(grupoId: string) {
  const { rows } = await pool.query('SELECT estudiante_id AS id FROM grupo_estudiantes WHERE grupo_id = $1', [grupoId]);
  return rows.map((r) => r.id as string);
}

// Una página de estudiantes, en orden alfabético por nombre
export async function paginaDeEstudiantes(grupoId: string, limite: number, desplazamiento: number) {
  const { rows } = await pool.query(
    `SELECT m.estudiante_id AS id
       FROM grupo_estudiantes m JOIN usuarios u ON u.id = m.estudiante_id
      WHERE m.grupo_id = $1
      ORDER BY u.nombre, u.id LIMIT $2 OFFSET $3`,
    [grupoId, limite, desplazamiento],
  );
  return rows.map((r) => r.id as string);
}

// TEMPORAL: cuando progreso (I3) exponga "capítulos aprobados" en su service, cambiar esto por esa función.
// Capítulos aprobados en total (no solo los asignados) de varios estudiantes a la vez.
export async function capitulosCompletadosDe(estudianteIds: string[]) {
  const { rows } = await pool.query(
    `SELECT estudiante_id AS id, COUNT(*)::int AS n
       FROM progreso_capitulo
      WHERE estudiante_id = ANY($1::uuid[]) AND completado_en IS NOT NULL
      GROUP BY estudiante_id`,
    [estudianteIds],
  );
  return new Map<string, number>(rows.map((r) => [r.id as string, r.n as number]));
}

// ---------------------------------------------------------------------
// Asignaciones
// ---------------------------------------------------------------------

// Si el capítulo ya estaba asignado al grupo, PostgreSQL lanza el error 23505
export async function crearAsignacion(grupoId: string, capituloId: string, fechaLimite: string) {
  const { rows } = await pool.query(
    `INSERT INTO asignaciones (grupo_id, capitulo_id, fecha_limite)
     VALUES ($1, $2, $3)
     RETURNING id, grupo_id AS "grupoId", capitulo_id AS "capituloId",
               fecha_limite AS "fechaLimite", fecha_creacion AS "fechaCreacion"`,
    [grupoId, capituloId, fechaLimite],
  );
  return rows[0] as FilaAsignacion;
}

// De la fecha límite más próxima a la más lejana
export async function listarAsignaciones(grupoId: string, limite: number, desplazamiento: number) {
  const [lista, total] = await Promise.all([
    pool.query(
      `SELECT ${COLUMNAS_ASIGNACION} FROM asignaciones a
        WHERE a.grupo_id = $1
        ORDER BY a.fecha_limite, a.id LIMIT $2 OFFSET $3`,
      [grupoId, limite, desplazamiento],
    ),
    pool.query('SELECT COUNT(*)::int AS n FROM asignaciones WHERE grupo_id = $1', [grupoId]),
  ]);
  return { filas: lista.rows as FilaAsignacion[], total: total.rows[0].n as number };
}

// Todas las asignaciones del grupo, sin paginar (para el resumen de progreso)
export async function todasLasAsignaciones(grupoId: string) {
  const { rows } = await pool.query(
    `SELECT ${COLUMNAS_ASIGNACION} FROM asignaciones a WHERE a.grupo_id = $1 ORDER BY a.fecha_limite, a.id`,
    [grupoId],
  );
  return rows as FilaAsignacion[];
}
