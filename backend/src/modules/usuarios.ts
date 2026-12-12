// Módulo usuarios: ver y editar el perfil, y cambiar la contraseña
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { autenticar } from '../shared/auth.js';
import { AppError } from '../shared/errores.js';

const router = Router();

const CAMPOS_ESTUDIANTE = ['nivelMCER', 'xp', 'nivelJugador', 'monedas', 'rachaActual', 'mejorRacha', 'ultimoDiaActivo', 'escudos', 'capitulosCompletados', 'insigniasObtenidas'];

const esTexto = (v: unknown): v is string => typeof v === 'string';

// Perfil según el rol ("PerfilUsuario"): el estudiante trae XP, nivel, monedas y racha; el docente, su institución.
// También lo usa el módulo autenticacion.
export async function obtenerPerfil(usuarioId: string) {
  const { rows } = await pool.query(
    `SELECT u.id, u.nombre, u.correo, u.rol, u.avatar_url AS "avatarUrl", u.fecha_registro AS "fechaRegistro",
            e.nivel_mcer AS "nivelMCER", e.xp, e.nivel_jugador AS "nivelJugador", e.monedas,
            e.racha_actual AS "rachaActual", e.mejor_racha AS "mejorRacha",
            to_char(e.ultimo_dia_activo, 'YYYY-MM-DD') AS "ultimoDiaActivo", e.escudos,
              (SELECT COUNT(*)::int FROM progreso_capitulo pc
              WHERE pc.estudiante_id = u.id AND pc.completado_en IS NOT NULL) AS "capitulosCompletados",
            (SELECT COUNT(*)::int FROM logros l WHERE l.estudiante_id = u.id) AS "insigniasObtenidas",
            d.institucion
       FROM usuarios u
       LEFT JOIN estudiantes e ON e.id = u.id
       LEFT JOIN docentes d ON d.id = u.id
      WHERE u.id = $1`,
    [usuarioId],
  );
  const perfil = rows[0];
  if (!perfil) throw new AppError(404, 'NO_ENCONTRADO', 'Usuario no encontrado.');

  if (perfil.rol !== 'estudiante') for (const campo of CAMPOS_ESTUDIANTE) delete perfil[campo];
  if (perfil.rol !== 'docente') delete perfil.institucion;
  return perfil;
}

// GET /usuarios/me: perfil del usuario con sesión iniciada
router.get('/usuarios/me', autenticar, async (req, res) => {
  res.json(await obtenerPerfil(req.usuario!.sub));
});

// PATCH /usuarios/me: edita el nombre o la foto (y la institución si es docente)
router.patch('/usuarios/me', autenticar, async (req, res) => {
  const { nombre, avatarUrl, institucion } = req.body ?? {};
  const { sub, rol } = req.usuario!;

  if (nombre !== undefined && (!esTexto(nombre) || nombre.trim().length < 2 || nombre.trim().length > 80))
    throw new AppError(400, 'VALIDACION', 'El nombre debe tener entre 2 y 80 caracteres.');
  if (avatarUrl !== undefined && avatarUrl !== null && !esTexto(avatarUrl))
    throw new AppError(400, 'VALIDACION', 'avatarUrl debe ser texto o null.');
  if (institucion !== undefined && (rol !== 'docente' || !esTexto(institucion)))
    throw new AppError(400, 'VALIDACION', 'Solo los docentes tienen institución.');

  if (nombre !== undefined) await pool.query('UPDATE usuarios SET nombre = $2 WHERE id = $1', [sub, nombre.trim()]);
  if (avatarUrl !== undefined) await pool.query('UPDATE usuarios SET avatar_url = $2 WHERE id = $1', [sub, avatarUrl]);
  if (institucion !== undefined) await pool.query('UPDATE docentes SET institucion = $2 WHERE id = $1', [sub, institucion]);

  res.json(await obtenerPerfil(sub));
});

// PUT /usuarios/me/contrasena: cambia la contraseña y cierra las sesiones de los otros dispositivos
router.put('/usuarios/me/contrasena', autenticar, async (req, res) => {
  const { contrasenaActual, nuevaContrasena } = req.body ?? {};
  const { sub, sid } = req.usuario!;

  if (!esTexto(contrasenaActual) || !esTexto(nuevaContrasena) || nuevaContrasena.length < 8)
    throw new AppError(400, 'VALIDACION', 'La nueva contraseña debe tener al menos 8 caracteres.');
  if (nuevaContrasena === contrasenaActual)
    throw new AppError(400, 'VALIDACION', 'La nueva contraseña debe ser distinta de la actual.');

  const { rows } = await pool.query('SELECT contrasena_hash FROM usuarios WHERE id = $1', [sub]);
  if (!rows[0] || !(await bcrypt.compare(contrasenaActual, rows[0].contrasena_hash)))
    throw new AppError(400, 'CONTRASENA_INCORRECTA', 'La contraseña actual no coincide.');

  await pool.query('UPDATE usuarios SET contrasena_hash = $2 WHERE id = $1', [sub, await bcrypt.hash(nuevaContrasena, 10)]);
  await pool.query('DELETE FROM sesiones WHERE usuario_id = $1 AND id <> $2', [sub, sid]); // deja solo este dispositivo
  res.status(204).end();
});

export default router;
