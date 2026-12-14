// Repository de notificaciones: solo consultas SQL (tabla notificaciones)
import { pool } from '../../db.js';

export type FilaNotificacion = {
  id: string;
  tipo: string;
  titulo: string;
  mensaje: string | null;
  datos: Record<string, unknown>;
  leida: boolean;
  creadaEn: Date;
};

const COLUMNAS = `id, tipo, titulo, mensaje, datos, leida, creada_en AS "creadaEn"`;

// Lista paginada, de la más nueva a la más vieja. leida: true/false filtra; null = todas.
export async function listar(usuarioId: string, leida: boolean | null, limite: number, desplazamiento: number) {
  const [lista, total, noLeidas] = await Promise.all([
    pool.query(
      `SELECT ${COLUMNAS} FROM notificaciones
        WHERE usuario_id = $1 AND ($2::boolean IS NULL OR leida = $2)
        ORDER BY creada_en DESC, id LIMIT $3 OFFSET $4`,
      [usuarioId, leida, limite, desplazamiento],
    ),
    pool.query('SELECT COUNT(*)::int AS n FROM notificaciones WHERE usuario_id = $1 AND ($2::boolean IS NULL OR leida = $2)', [
      usuarioId,
      leida,
    ]),
    pool.query('SELECT COUNT(*)::int AS n FROM notificaciones WHERE usuario_id = $1 AND leida = FALSE', [usuarioId]),
  ]);
  return { filas: lista.rows as FilaNotificacion[], total: total.rows[0].n as number, noLeidas: noLeidas.rows[0].n as number };
}

// Solo actualiza si la notificación es del usuario; devuelve null si no existe o es de otro
export async function marcar(usuarioId: string, notificacionId: string, leida: boolean) {
  const { rows } = await pool.query(
    `UPDATE notificaciones SET leida = $3 WHERE id = $2 AND usuario_id = $1 RETURNING ${COLUMNAS}`,
    [usuarioId, notificacionId, leida],
  );
  return (rows[0] ?? null) as FilaNotificacion | null;
}

export async function marcarTodasLeidas(usuarioId: string) {
  await pool.query('UPDATE notificaciones SET leida = TRUE WHERE usuario_id = $1 AND leida = FALSE', [usuarioId]);
}

// Un mismo aviso para varios usuarios en una sola consulta
export async function crearParaVarios(
  usuarioIds: string[],
  tipo: string,
  titulo: string,
  mensaje: string,
  datos: Record<string, unknown>,
) {
  if (!usuarioIds.length) return;
  await pool.query(
    `INSERT INTO notificaciones (usuario_id, tipo, titulo, mensaje, datos)
     SELECT u, $2, $3, $4, $5::jsonb FROM unnest($1::uuid[]) AS u`,
    [usuarioIds, tipo, titulo, mensaje, JSON.stringify(datos)],
  );
}
