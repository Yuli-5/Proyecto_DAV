// Datos para la demostración: un grupo con estudiantes, asignaciones, avance y avisos.
// Se crean al arrancar, después de las cuentas de prueba, y solo si el grupo demo todavía no existe.
// Para apagarlos: DATOS_DEMO=false en backend/.env
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { crearUsuario, existeCorreo } from '../modules/autenticacion.js';
import * as grupos from '../modules/grupos/grupos.repository.js';
import { notificarAsignacionNueva } from '../modules/notificaciones/notificaciones.service.js';

const CODIGO_GRUPO = 'ARENA2';
const CONTRASENA = 'Estudiante123!';
const DIA_MS = 24 * 60 * 60 * 1000;

// Capítulos de "Tu primer día como ingeniero" (ver database/init.sql)
const CAPITULOS = [
  { id: '30000000-0000-4000-8000-000000000001', numero: 1, titulo: 'Welcome to the team', diasLimite: -2 }, // ya vencida
  { id: '30000000-0000-4000-8000-000000000002', numero: 2, titulo: 'Your first task', diasLimite: 7 },
  { id: '30000000-0000-4000-8000-000000000003', numero: 3, titulo: 'The first meeting', diasLimite: 14 },
];
const STORYLINE_TITULO = 'Tu primer día como ingeniero';

type Avance = { cap: number; estado: 'completado' | 'en_curso'; puntaje?: number; estrellas?: number; hace?: number };
const ESTUDIANTES: {
  nombre: string;
  correo: string;
  nivelMCER: string | null;
  xp: number;
  nivelJugador: number;
  monedas: number;
  racha: number;
  avances: Avance[];
}[] = [
  // Terminó todo a tiempo
  { nombre: 'Ana Pérez', correo: 'ana.perez@linguarena.app', nivelMCER: 'A2', xp: 160, nivelJugador: 2, monedas: 30, racha: 3,
    avances: [{ cap: 0, estado: 'completado', puntaje: 100, estrellas: 3, hace: 4 }, { cap: 1, estado: 'completado', puntaje: 80, estrellas: 2, hace: 1 }] },
  // Entregó el capítulo 1 tarde y va por el 2
  { nombre: 'Carlos Mejía', correo: 'carlos.mejia@linguarena.app', nivelMCER: 'A2', xp: 70, nivelJugador: 1, monedas: 10, racha: 1,
    avances: [{ cap: 0, estado: 'completado', puntaje: 70, estrellas: 1, hace: 1 }, { cap: 1, estado: 'en_curso' }] },
  // Empezó el capítulo 1 y no lo terminó
  { nombre: 'María Fernández', correo: 'maria.fernandez@linguarena.app', nivelMCER: 'B1', xp: 10, nivelJugador: 1, monedas: 0, racha: 1,
    avances: [{ cap: 0, estado: 'en_curso' }] },
  // Sin prueba de nivel ni avance
  { nombre: 'Luis Castillo', correo: 'luis.castillo@linguarena.app', nivelMCER: null, xp: 0, nivelJugador: 1, monedas: 0, racha: 0, avances: [] },
];

async function idDe(correo: string) {
  const { rows } = await pool.query('SELECT id FROM usuarios WHERE correo = $1', [correo]);
  return (rows[0]?.id ?? null) as string | null;
}

async function crearEstudiante(e: (typeof ESTUDIANTES)[number]) {
  if (!(await existeCorreo(e.correo))) {
    await crearUsuario({ nombre: e.nombre, correo: e.correo, contrasenaHash: await bcrypt.hash(CONTRASENA, 10), rol: 'estudiante' });
  }
  const id = (await idDe(e.correo))!;
  await pool.query(
    `UPDATE estudiantes SET nivel_mcer = $2, xp = $3, nivel_jugador = $4, monedas = $5,
            racha_actual = $6, mejor_racha = $6, ultimo_dia_activo = CASE WHEN $6 > 0 THEN CURRENT_DATE END
      WHERE id = $1`,
    [id, e.nivelMCER, e.xp, e.nivelJugador, e.monedas, e.racha],
  );
  for (const a of e.avances) {
    await pool.query(
      `INSERT INTO progreso_capitulo (estudiante_id, capitulo_id, estado, escena_actual, partida, puntaje, estrellas, completado_en, iniciado_en)
       VALUES ($1, $2, $3, $4, 1, $5, $6, $7, NOW() - make_interval(days => $8))
       ON CONFLICT DO NOTHING`,
      [
        id,
        CAPITULOS[a.cap].id,
        a.estado,
        a.estado === 'en_curso' ? 2 : null,
        a.puntaje ?? null,
        a.estrellas ?? null,
        a.estado === 'completado' ? new Date(Date.now() - (a.hace ?? 0) * DIA_MS).toISOString() : null,
        (a.hace ?? 0) + 1,
      ],
    );
  }
  return id;
}

export async function crearDatosDemo() {
  if (process.env.DATOS_DEMO === 'false') return;
  if (await grupos.grupoPorCodigo(CODIGO_GRUPO)) return;

  const docenteId = await idDe('docente@linguarena.app');
  const { rowCount } = await pool.query('SELECT 1 FROM capitulos WHERE id = ANY($1::uuid[])', [CAPITULOS.map((c) => c.id)]);
  if (!docenteId || rowCount !== CAPITULOS.length) {
    console.log('Datos demo omitidos: falta el docente de prueba o la storyline semilla.');
    return;
  }

  const miembros = [await idDe('estudiante@linguarena.app')];
  for (const e of ESTUDIANTES) miembros.push(await crearEstudiante(e));

  const grupoId = await grupos.crearGrupo(docenteId, 'Inglés Técnico', '1368', CODIGO_GRUPO);
  for (const id of miembros) if (id) await grupos.agregarMiembro(grupoId, id);

  const estudiantes = miembros.filter((m): m is string => Boolean(m));
  for (const c of CAPITULOS) {
    const fechaLimite = new Date(Date.now() + c.diasLimite * DIA_MS).toISOString();
    const asignacion = await grupos.crearAsignacion(grupoId, c.id, fechaLimite);
    // Solo se avisa de las asignaciones vigentes
    if (c.diasLimite > 0)
      await notificarAsignacionNueva(estudiantes, {
        grupoId,
        grupoNombre: 'Inglés Técnico',
        asignacionId: asignacion.id,
        capituloId: c.id,
        capituloTitulo: c.titulo,
        capituloNumero: c.numero,
        storylineTitulo: STORYLINE_TITULO,
        fechaLimite,
      });
  }
  console.log(`Datos demo creados: grupo "Inglés Técnico" (código ${CODIGO_GRUPO}) con ${estudiantes.length} estudiantes.`);
}
