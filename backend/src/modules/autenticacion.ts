// Módulo autenticacion: registro, login, renovar el token y cerrar sesión
import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { autenticar, type Rol, type SesionToken } from '../shared/auth.js';
import { AppError } from '../shared/errores.js';
import { obtenerPerfil } from './usuarios.js';

const router = Router();

const DURACION_ACCESS = 60 * 60; // 1 hora, en segundos
const DIAS_REFRESH = 30;
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MINUTOS_RECUPERACION = 30;

const esTexto = (v: unknown): v is string => typeof v === 'string';

// En la base solo se guarda el hash del token de renovación
const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

// ---------------------------------------------------------------------
// Ayudantes (los dos primeros también los usa bootstrap/usuariosSemilla.ts)
// ---------------------------------------------------------------------

export async function existeCorreo(correo: string) {
  const { rowCount } = await pool.query('SELECT 1 FROM usuarios WHERE correo = $1', [correo]);
  return Boolean(rowCount);
}

// Crea el usuario y su fila en estudiantes, docentes o administradores en una sola consulta
// (si una parte falla, no se guarda nada). Devuelve el id.
export async function crearUsuario(datos: { nombre: string; correo: string; contrasenaHash: string; rol: Rol; institucion?: string | null }) {
  const { rows } = await pool.query(
    `WITH u AS (
       INSERT INTO usuarios (nombre, correo, contrasena_hash, rol) VALUES ($1, $2, $3, $4) RETURNING id
     ), e AS (
       INSERT INTO estudiantes (id) SELECT id FROM u WHERE $4 = 'estudiante'
     ), d AS (
       INSERT INTO docentes (id, institucion) SELECT id, $5 FROM u WHERE $4 = 'docente'
     ), a AS (
       INSERT INTO administradores (id) SELECT id FROM u WHERE $4 = 'administrador'
     )
     SELECT id FROM u`,
    [datos.nombre, datos.correo, datos.contrasenaHash, datos.rol, datos.institucion ?? null],
  );
  return rows[0].id as string;
}

// Crea una sesión (un dispositivo) y devuelve los tokens ("Tokens" en endpoints.yaml)
async function crearTokens(usuarioId: string, rol: Rol) {
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const { rows } = await pool.query(
    `INSERT INTO sesiones (usuario_id, refresh_token_hash, expira_en)
     VALUES ($1, $2, NOW() + make_interval(days => $3)) RETURNING id`,
    [usuarioId, hashToken(refreshToken), DIAS_REFRESH],
  );
  const datos: SesionToken = { sub: usuarioId, rol, sid: rows[0].id };
  const accessToken = jwt.sign(datos, process.env.JWT_SECRET!, { expiresIn: DURACION_ACCESS });
  return { accessToken, refreshToken, tipo: 'Bearer', expiraEn: DURACION_ACCESS };
}

// ---------------------------------------------------------------------
// Rutas
// ---------------------------------------------------------------------

// POST /auth/recuperar-contrasena: genera el enlace para restablecer la contraseña.
router.post('/auth/recuperar-contrasena', async (req, res) => {
  const { correo } = req.body ?? {};
  if (!esTexto(correo) || !CORREO_VALIDO.test(correo))
    throw new AppError(400, 'VALIDACION', 'El correo no es válido.');

  const { rows } = await pool.query('SELECT id FROM usuarios WHERE correo = $1', [correo.toLowerCase()]);
  const usuario = rows[0];

  if (usuario) {
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query(
      `INSERT INTO tokens_recuperacion (usuario_id, token_hash, expira_en)
       VALUES ($1, $2, NOW() + make_interval(mins => $3))`,
      [usuario.id, hashToken(token), MINUTOS_RECUPERACION],
    );
    const enlace = `${process.env.APP_URL || 'http://localhost:5173'}/?restablecer=${token}`;
    console.log(`Enlace para restablecer la contraseña de ${correo}: ${enlace}`);
  }

  res.status(202).end();
});

// POST /auth/restablecer-contrasena: cambia la contraseña con el token del enlace y cierra todas las sesiones
router.post('/auth/restablecer-contrasena', async (req, res) => {
  const { token, nuevaContrasena } = req.body ?? {};
  if (!esTexto(token)) throw new AppError(400, 'VALIDACION', 'token es obligatorio.');
  if (!esTexto(nuevaContrasena) || nuevaContrasena.length < 8)
    throw new AppError(400, 'VALIDACION', 'La contraseña debe tener al menos 8 caracteres.');

  const { rows } = await pool.query(
    `UPDATE tokens_recuperacion SET usado_en = NOW()
      WHERE token_hash = $1 AND usado_en IS NULL AND expira_en > NOW()
      RETURNING usuario_id`,
    [hashToken(token)],
  );
  if (!rows[0]) throw new AppError(401, 'TOKEN_INVALIDO', 'El enlace no es válido, ya se usó o venció.');

  const usuarioId = rows[0].usuario_id;
  await pool.query('UPDATE usuarios SET contrasena_hash = $1 WHERE id = $2', [
    await bcrypt.hash(nuevaContrasena, 10),
    usuarioId,
  ]);
  await pool.query('DELETE FROM sesiones WHERE usuario_id = $1', [usuarioId]);
  res.status(204).end();
});

// POST /auth/registro: crea la cuenta (estudiante o docente) y devuelve { usuario, tokens }
router.post('/auth/registro', async (req, res) => {
  const { nombre, correo, contrasena, rol = 'estudiante', institucion = null } = req.body ?? {};

  if (!esTexto(nombre) || nombre.trim().length < 2 || nombre.trim().length > 80)
    throw new AppError(400, 'VALIDACION', 'El nombre debe tener entre 2 y 80 caracteres.');
  if (!esTexto(correo) || !CORREO_VALIDO.test(correo))
    throw new AppError(400, 'VALIDACION', 'El correo no es válido.');
  if (!esTexto(contrasena) || contrasena.length < 8)
    throw new AppError(400, 'VALIDACION', 'La contraseña debe tener al menos 8 caracteres.');
  if (rol !== 'estudiante' && rol !== 'docente')
    throw new AppError(400, 'VALIDACION', 'El rol debe ser "estudiante" o "docente".');

  const correoNormalizado = correo.toLowerCase();
  if (await existeCorreo(correoNormalizado)) throw new AppError(409, 'CONFLICTO', 'Ya existe una cuenta con ese correo.');

  const id = await crearUsuario({
    nombre: nombre.trim(),
    correo: correoNormalizado,
    contrasenaHash: await bcrypt.hash(contrasena, 10),
    rol,
    institucion,
  });
  res.status(201).json({ usuario: await obtenerPerfil(id), tokens: await crearTokens(id, rol) });
});

// POST /auth/login: revisa correo y contraseña, y devuelve { usuario, tokens }
router.post('/auth/login', async (req, res) => {
  const { correo, contrasena } = req.body ?? {};
  if (!esTexto(correo) || !esTexto(contrasena))
    throw new AppError(400, 'VALIDACION', 'Correo y contraseña son obligatorios.');

  const { rows } = await pool.query('SELECT id, rol, contrasena_hash FROM usuarios WHERE correo = $1', [correo.toLowerCase()]);
  const usuario = rows[0];
  // Mismo mensaje en los dos casos para no revelar qué correos existen
  if (!usuario || !(await bcrypt.compare(contrasena, usuario.contrasena_hash)))
    throw new AppError(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');

  res.json({ usuario: await obtenerPerfil(usuario.id), tokens: await crearTokens(usuario.id, usuario.rol) });
});

// POST /auth/refresh: cambia el token de renovación por tokens nuevos (el viejo deja de servir)
router.post('/auth/refresh', async (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (!esTexto(refreshToken)) throw new AppError(400, 'VALIDACION', 'refreshToken es obligatorio.');

  const { rows } = await pool.query(
    `DELETE FROM sesiones s USING usuarios u
      WHERE s.refresh_token_hash = $1 AND s.expira_en > NOW() AND u.id = s.usuario_id
      RETURNING u.id, u.rol`,
    [hashToken(refreshToken)],
  );
  if (!rows[0]) throw new AppError(401, 'NO_AUTENTICADO', 'El token de renovación no es válido o expiró.');

  res.json(await crearTokens(rows[0].id, rows[0].rol));
});

// POST /auth/logout: cierra la sesión de este dispositivo (pide token, como dice endpoints.yaml)
router.post('/auth/logout', autenticar, async (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (!esTexto(refreshToken)) throw new AppError(400, 'VALIDACION', 'refreshToken es obligatorio.');

  await pool.query('DELETE FROM sesiones WHERE refresh_token_hash = $1 AND usuario_id = $2', [
    hashToken(refreshToken),
    req.usuario!.sub,
  ]);
  res.status(204).end();
});

export default router;
