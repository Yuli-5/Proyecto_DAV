// Service de grupos: reglas de negocio y permisos (RN-07, RN-08)
// Usa los services de otros módulos, nunca sus repositories:
//   usuarios (I1): obtenerPerfil · capitulos (I2): resumenCapitulo · progreso (I3): progresoDe, estadoCapitulo
//   notificaciones (I4): notificarAsignacionNueva
import crypto from 'node:crypto';
import { AppError } from '../../shared/errores.js';
import type { Rol } from '../../shared/auth.js';
import { obtenerPerfil } from '../usuarios.js';
import { resumenCapitulo } from '../capitulos/capitulos.service.js';
import { estadoCapitulo, progresoDe } from '../progreso/progreso.service.js';
import { notificarAsignacionNueva } from '../notificaciones/notificaciones.service.js';
import * as repo from './grupos.repository.js';
import type { FilaAsignacion, FilaGrupo } from './grupos.repository.js';

export type Sesion = { sub: string; rol: Rol };

// Sin 0, O, 1, I ni L para que el código se lea bien en pantalla
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LARGO_CODIGO = 6;
const INTENTOS_CODIGO = 10;

const generarCodigo = () => Array.from({ length: LARGO_CODIGO }, () => ALFABETO[crypto.randomInt(ALFABETO.length)]).join('');

// 23505 = violación de UNIQUE en PostgreSQL
const esDuplicado = (error: unknown) => (error as { code?: string }).code === '23505';

const paginacion = (pagina: number, limite: number, total: number) => ({
  pagina,
  limite,
  total,
  totalPaginas: Math.ceil(total / limite),
});

// El código de invitación solo lo ve el docente dueño (esquema "Grupo")
function aGrupo(f: FilaGrupo, verCodigo: boolean) {
  return {
    id: f.id,
    nombre: f.nombre,
    seccion: f.seccion,
    ...(verCodigo ? { codigoInvitacion: f.codigoInvitacion } : {}),
    docenteId: f.docenteId,
    totalEstudiantes: f.totalEstudiantes,
  };
}

// ---------------------------------------------------------------------
// Permisos
// ---------------------------------------------------------------------

async function grupoExistente(grupoId: string) {
  const grupo = await repo.obtenerGrupo(grupoId);
  if (!grupo) throw new AppError(404, 'NO_ENCONTRADO', 'El grupo no existe.');
  return grupo;
}

// El grupo debe existir (404) y ser del docente que pregunta (403)
async function grupoDelDocente(docenteId: string, grupoId: string) {
  const grupo = await grupoExistente(grupoId);
  if (grupo.docenteId !== docenteId)
    throw new AppError(403, 'PROHIBIDO', 'Solo el docente dueño del grupo puede hacer esto.');
  return grupo;
}

// ---------------------------------------------------------------------
// Grupos
// ---------------------------------------------------------------------

// POST /grupos
export async function crearGrupo(docenteId: string, nombre: string, seccion: string | null) {
  // El código es aleatorio; si justo coincide con uno existente, se genera otro
  for (let intento = 0; intento < INTENTOS_CODIGO; intento++) {
    try {
      const id = await repo.crearGrupo(docenteId, nombre, seccion, generarCodigo());
      return aGrupo((await repo.obtenerGrupo(id))!, true);
    } catch (error) {
      if (!esDuplicado(error)) throw error;
    }
  }
  throw new AppError(500, 'ERROR_INTERNO', 'No se pudo generar un código de invitación único.');
}

// GET /grupos: los del docente (con código) o los del estudiante (sin código)
export async function listarGrupos(usuario: Sesion, pagina: number, limite: number) {
  const desplazamiento = (pagina - 1) * limite;
  if (usuario.rol === 'docente') {
    const { filas, total } = await repo.listarGruposDeDocente(usuario.sub, limite, desplazamiento);
    return { datos: filas.map((f) => aGrupo(f, true)), paginacion: paginacion(pagina, limite, total) };
  }
  if (usuario.rol === 'estudiante') {
    const { filas, total } = await repo.listarGruposDeEstudiante(usuario.sub, limite, desplazamiento);
    return { datos: filas.map((f) => aGrupo(f, false)), paginacion: paginacion(pagina, limite, total) };
  }
  // El administrador no crea ni se une a grupos
  return { datos: [], paginacion: paginacion(pagina, limite, 0) };
}

// POST /grupos/unirse
export async function unirse(estudianteId: string, codigoInvitacion: string) {
  const grupo = await repo.grupoPorCodigo(codigoInvitacion.trim().toUpperCase());
  if (!grupo) throw new AppError(404, 'NO_ENCONTRADO', 'Ningún grupo tiene ese código.');

  const agregado = await repo.agregarMiembro(grupo.id, estudianteId);
  if (!agregado) throw new AppError(409, 'YA_ES_MIEMBRO', 'Ya eres miembro de este grupo.');

  return aGrupo((await repo.obtenerGrupo(grupo.id))!, false);
}

// ---------------------------------------------------------------------
// Asignaciones
// ---------------------------------------------------------------------

type Resumen = NonNullable<Awaited<ReturnType<typeof resumenCapitulo>>>;

// Resumen (título, número, storyline) de cada capítulo distinto, pedido una sola vez a capitulos
async function resumenesDe(capituloIds: string[]) {
  const unicos = [...new Set(capituloIds)];
  const pares = await Promise.all(unicos.map(async (id) => [id, await resumenCapitulo(id)] as const));
  return new Map<string, Resumen>(pares.filter((p): p is readonly [string, Resumen] => p[1] !== null));
}

function aAsignacion(f: FilaAsignacion, r?: Resumen) {
  return {
    id: f.id,
    grupoId: f.grupoId,
    capituloId: f.capituloId,
    fechaLimite: f.fechaLimite,
    fechaCreacion: f.fechaCreacion,
    ...(r ? { capitulo: { storylineId: r.storylineId, storylineTitulo: r.storylineTitulo, numero: r.numero, titulo: r.titulo } } : {}),
  };
}

// POST /grupos/{grupoId}/asignaciones
export async function asignarCapitulo(docenteId: string, grupoId: string, capituloId: string, fechaLimite: string) {
  const grupo = await grupoDelDocente(docenteId, grupoId);

  // Solo se asignan capítulos que existen y están publicados (RN-09)
  const capitulo = await resumenCapitulo(capituloId);
  if (!capitulo || !capitulo.publicado)
    throw new AppError(404, 'NO_ENCONTRADO', 'El capítulo no existe o su storyline no está publicada.');

  let asignacion: FilaAsignacion;
  try {
    asignacion = await repo.crearAsignacion(grupoId, capituloId, fechaLimite);
  } catch (error) {
    if (esDuplicado(error))
      throw new AppError(409, 'ASIGNACION_DUPLICADA', 'Ese capítulo ya está asignado a este grupo.');
    throw error;
  }

  // Un aviso para cada estudiante del grupo. Si falla, la asignación ya quedó creada: solo se registra el error.
  try {
    await notificarAsignacionNueva(await repo.idsDeEstudiantes(grupoId), {
      grupoId,
      grupoNombre: grupo.nombre,
      asignacionId: asignacion.id,
      capituloId,
      capituloTitulo: capitulo.titulo,
      capituloNumero: capitulo.numero,
      storylineTitulo: capitulo.storylineTitulo,
      fechaLimite,
    });
  } catch (error) {
    console.error('No se pudieron crear las notificaciones de la asignación:', error);
  }

  return aAsignacion(asignacion, capitulo);
}

// GET /grupos/{grupoId}/asignaciones: el docente dueño o un estudiante del grupo (RN-07)
export async function listarAsignaciones(usuario: Sesion, grupoId: string, pagina: number, limite: number) {
  const grupo = await grupoExistente(grupoId);
  const permitido =
    (usuario.rol === 'docente' && grupo.docenteId === usuario.sub) ||
    (usuario.rol === 'estudiante' && (await repo.esMiembro(grupoId, usuario.sub)));
  if (!permitido) throw new AppError(403, 'PROHIBIDO', 'Solo el docente dueño y los estudiantes del grupo pueden verlo.');

  const { filas, total } = await repo.listarAsignaciones(grupoId, limite, (pagina - 1) * limite);
  const resumenes = await resumenesDe(filas.map((f) => f.capituloId));
  return {
    datos: filas.map((f) => aAsignacion(f, resumenes.get(f.capituloId))),
    paginacion: paginacion(pagina, limite, total),
  };
}

// ---------------------------------------------------------------------
// Progreso (solo el docente dueño, RN-08)
// ---------------------------------------------------------------------

type Progreso = Awaited<ReturnType<typeof progresoDe>>[number];
const clave = (estudianteId: string, capituloId: string) => `${estudianteId}|${capituloId}`;

async function progresosEn(estudianteIds: string[], asignaciones: FilaAsignacion[]) {
  const capituloIds = [...new Set(asignaciones.map((a) => a.capituloId))];
  if (!estudianteIds.length || !capituloIds.length) return new Map<string, Progreso>();
  const progresos = await progresoDe(estudianteIds, capituloIds);
  return new Map(progresos.map((p) => [clave(p.estudianteId, p.capituloId), p]));
}

// Avance de un estudiante en cada asignación ("AvanceAsignacion")
function avancesDe(estudianteId: string, asignaciones: FilaAsignacion[], resumenes: Map<string, Resumen>, progresos: Map<string, Progreso>) {
  return Promise.all(
    asignaciones.map(async (a) => {
      const r = resumenes.get(a.capituloId)!;
      const p = progresos.get(clave(estudianteId, a.capituloId));
      const completadoEn = p?.completadoEn ?? null;
      // Quien ya aprobó el capítulo cuenta como "completado", aunque lo esté repitiendo.
      // Si nunca lo inició, progreso dice si le toca "disponible" o "bloqueado" (RN-01).
      const estado = completadoEn
        ? 'completado'
        : p
          ? p.estado
          : (await estadoCapitulo(estudianteId, { id: a.capituloId, storylineId: r.storylineId, numero: r.numero })).estado;
      return {
        asignacionId: a.id,
        capituloId: a.capituloId,
        titulo: r.titulo,
        fechaLimite: a.fechaLimite,
        estado,
        puntaje: p?.puntaje ?? null,
        estrellas: p?.estrellas ?? null,
        completadoEn,
        aTiempo: completadoEn ? new Date(completadoEn) <= new Date(a.fechaLimite) : null,
      };
    }),
  );
}

// "ProgresoEstudianteGrupo": datos del perfil más el avance en las asignaciones
async function progresoDeEstudiante(
  estudianteId: string,
  capitulosCompletados: number,
  asignaciones: FilaAsignacion[],
  resumenes: Map<string, Resumen>,
  progresos: Map<string, Progreso>,
) {
  const perfil = await obtenerPerfil(estudianteId);
  return {
    estudianteId: perfil.id,
    nombre: perfil.nombre,
    nivelMCER: perfil.nivelMCER ?? null,
    nivelJugador: perfil.nivelJugador,
    rachaActual: perfil.rachaActual,
    ultimoDiaActivo: perfil.ultimoDiaActivo ?? null,
    capitulosCompletados,
    asignaciones: await avancesDe(estudianteId, asignaciones, resumenes, progresos),
  };
}

// GET /grupos/{grupoId}/progreso
export async function progresoDelGrupo(docenteId: string, grupoId: string, pagina: number, limite: number) {
  await grupoDelDocente(docenteId, grupoId);

  const asignaciones = await repo.todasLasAsignaciones(grupoId);
  const todos = await repo.idsDeEstudiantes(grupoId);
  const resumenes = await resumenesDe(asignaciones.map((a) => a.capituloId));
  const progresos = await progresosEn(todos, asignaciones);

  // Resumen por asignación, contando a todos los estudiantes del grupo.
  // Quien ya aprobó el capítulo "completó" (aunque lo repita); un par sin progreso nunca lo inició.
  const resumenAsignaciones = asignaciones.map((a) => {
    let completaron = 0;
    let enCurso = 0;
    let suma = 0;
    let conPuntaje = 0;
    for (const id of todos) {
      const p = progresos.get(clave(id, a.capituloId));
      if (!p) continue;
      if (p.completadoEn) {
        completaron++;
        if (p.puntaje !== null && p.puntaje !== undefined) {
          suma += p.puntaje;
          conPuntaje++;
        }
      } else if (p.estado === 'en_curso') {
        enCurso++;
      }
    }
    return {
      asignacionId: a.id,
      capituloId: a.capituloId,
      titulo: resumenes.get(a.capituloId)!.titulo,
      fechaLimite: a.fechaLimite,
      completaron,
      enCurso,
      sinIniciar: todos.length - completaron - enCurso,
      porcentajeCompletado: todos.length ? Math.round((completaron * 100) / todos.length) : 0,
      puntajePromedio: conPuntaje ? Math.round((suma / conPuntaje) * 10) / 10 : null,
    };
  });

  // Solo la página pedida lleva el detalle de cada estudiante
  const ids = await repo.paginaDeEstudiantes(grupoId, limite, (pagina - 1) * limite);
  const completados = await repo.capitulosCompletadosDe(ids);
  const estudiantes = await Promise.all(
    ids.map((id) => progresoDeEstudiante(id, completados.get(id) ?? 0, asignaciones, resumenes, progresos)),
  );

  return {
    grupoId,
    totalEstudiantes: todos.length,
    asignaciones: resumenAsignaciones,
    estudiantes,
    paginacion: paginacion(pagina, limite, todos.length),
  };
}

// GET /grupos/{grupoId}/estudiantes/{estudianteId}/progreso
export async function progresoDeUnEstudiante(docenteId: string, grupoId: string, estudianteId: string) {
  await grupoDelDocente(docenteId, grupoId);
  if (!(await repo.esMiembro(grupoId, estudianteId)))
    throw new AppError(404, 'NO_ENCONTRADO', 'El estudiante no pertenece a este grupo.');

  const asignaciones = await repo.todasLasAsignaciones(grupoId);
  const resumenes = await resumenesDe(asignaciones.map((a) => a.capituloId));
  const progresos = await progresosEn([estudianteId], asignaciones);
  const completados = await repo.capitulosCompletadosDe([estudianteId]);
  return progresoDeEstudiante(estudianteId, completados.get(estudianteId) ?? 0, asignaciones, resumenes, progresos);
}
