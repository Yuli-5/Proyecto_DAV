import { pool } from '../../db.js';

const COLUMNAS_ESTADO = `xp, nivel_jugador AS "nivelJugador", monedas, racha_actual AS "rachaActual",
                         mejor_racha AS "mejorRacha", escudos`;

const INSIGNIA_JSON = `json_build_object('id', i.id, 'nombre', i.nombre, 'descripcion', i.descripcion,
                                         'criterio', i.criterio, 'iconoUrl', i.icono_url)`;

export async function leerEstado(estudianteId: string) {
  const { rows } = await pool.query(`SELECT ${COLUMNAS_ESTADO} FROM estudiantes WHERE id = $1`, [estudianteId]);
  return rows[0] ?? null;
}

// Suma XP, recalcula el nivel y la racha: mismo día no cambia, día siguiente +1, si pasa más de un día vuelve a 1
export async function sumarXpYRacha(estudianteId: string, xp: number, xpPorNivel: number) {
  const racha = `CASE
      WHEN ultimo_dia_activo = CURRENT_DATE THEN GREATEST(racha_actual, 1)
      WHEN ultimo_dia_activo = CURRENT_DATE - 1 THEN racha_actual + 1
      ELSE 1
    END`;
  const { rows } = await pool.query(
    `UPDATE estudiantes
        SET xp = xp + $2,
            nivel_jugador = (xp + $2) / $3 + 1,
            racha_actual = ${racha},
            mejor_racha = GREATEST(mejor_racha, ${racha}),
            ultimo_dia_activo = CURRENT_DATE
      WHERE id = $1
      RETURNING ${COLUMNAS_ESTADO}`,
    [estudianteId, xp, xpPorNivel],
  );
  return rows[0] ?? null;
}

export async function sumarMonedas(estudianteId: string, monedas: number) {
  await pool.query('UPDATE estudiantes SET monedas = monedas + $2 WHERE id = $1', [estudianteId, monedas]);
}

// Entrega las insignias de esos criterios que el estudiante aún no tiene y devuelve las nuevas
export async function entregarInsignias(estudianteId: string, criterios: string[]) {
  const { rows } = await pool.query(
    `WITH nuevos AS (
       INSERT INTO logros (estudiante_id, insignia_id)
       SELECT $1, id FROM insignias WHERE criterio = ANY($2::text[])
       ON CONFLICT (estudiante_id, insignia_id) DO NOTHING
       RETURNING insignia_id, fecha_obtencion
     )
     SELECT $1::uuid AS "estudianteId", n.fecha_obtencion AS "fechaObtencion", i.xp, ${INSIGNIA_JSON} AS insignia
       FROM nuevos n JOIN insignias i ON i.id = n.insignia_id`,
    [estudianteId, criterios],
  );
  return rows as { estudianteId: string; fechaObtencion: Date; xp: number; insignia: unknown }[];
}


export async function comprarPista(estudianteId: string, actividadId: string, costo: number) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const compra = await cliente.query(
      `INSERT INTO pistas_compradas (estudiante_id, actividad_id, costo) VALUES ($1, $2, $3)
       ON CONFLICT (estudiante_id, actividad_id) DO NOTHING`,
      [estudianteId, actividadId, costo],
    );
    if (compra.rowCount === 0) {
      await cliente.query('COMMIT');
      return 'ya_pedida' as const;
    }
    const cobro = await cliente.query('UPDATE estudiantes SET monedas = monedas - $2 WHERE id = $1 AND monedas >= $2', [
      estudianteId,
      costo,
    ]);
    if (cobro.rowCount === 0) {
      await cliente.query('ROLLBACK');
      return 'sin_saldo' as const;
    }
    await cliente.query('COMMIT');
    return 'cobrada' as const;
  } catch (error) {
    await cliente.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    cliente.release();
  }
}

export async function listarLogros(estudianteId: string, limite: number, desplazamiento: number) {
  const { rows } = await pool.query(
    `SELECT l.estudiante_id AS "estudianteId", l.fecha_obtencion AS "fechaObtencion", ${INSIGNIA_JSON} AS insignia
       FROM logros l JOIN insignias i ON i.id = l.insignia_id
      WHERE l.estudiante_id = $1
      ORDER BY l.fecha_obtencion DESC, i.nombre
      LIMIT $2 OFFSET $3`,
    [estudianteId, limite, desplazamiento],
  );
  return rows;
}

export async function contarLogros(estudianteId: string) {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM logros WHERE estudiante_id = $1', [estudianteId]);
  return rows[0].total as number;
}

export async function listarInsignias() {
  const { rows } = await pool.query(
    'SELECT id, nombre, descripcion, criterio, icono_url AS "iconoUrl" FROM insignias ORDER BY xp, nombre',
  );
  return rows;
}
