// Service de capitulos: reglas de negocio (RN-01, RN-02, RN-06, RN-09)
import { AppError } from '../../shared/errores.js';
import * as repo from './capitulos.repository.js';

export type { StorylineNueva } from './capitulos.repository.js';
export type ConsultaCatalogo = { nivelMCER: string | null; tema: string | null; pagina: number; limite: number };
type EstadoCapitulo = 'bloqueado' | 'disponible' | 'en_curso' | 'completado';
type ProgresoBasico = { estado: EstadoCapitulo; estrellas: number | null };

// GET /storylines: catálogo con "recomendada" según el nivel del estudiante (RN-06)
export async function listarStorylines(usuarioId: string, c: ConsultaCatalogo) {
  const nivelEstudiante = await repo.nivelDelEstudiante(usuarioId);
  const [datos, total] = await Promise.all([
    repo.listarStorylinesPublicadas({
      nivelMCER: c.nivelMCER,
      tema: c.tema,
      nivelEstudiante,
      limite: c.limite,
      desplazamiento: (c.pagina - 1) * c.limite,
    }),
    repo.contarStorylinesPublicadas(c.nivelMCER, c.tema),
  ]);
  return {
    datos,
    paginacion: { pagina: c.pagina, limite: c.limite, total, totalPaginas: Math.ceil(total / c.limite) },
  };
}

// Lo usa nivelacion para recomendar al terminar la prueba (RN-06): las publicadas del nivel asignado
export async function storylinesRecomendadas(nivelMCER: string) {
  return repo.listarStorylinesPublicadas({ nivelMCER, tema: null, nivelEstudiante: nivelMCER, limite: 100, desplazamiento: 0 });
}

// TEMPORAL: cuando I3 tenga progreso.progresoDe(estudianteIds, capituloIds), cambiar esto por esa función.
// Devuelve el progreso por id de capítulo; sin datos, todos quedan sin progreso.
async function progresoDe(_estudianteId: string, _capituloIds: string[]) {
  return new Map<string, ProgresoBasico>();
}

// Estado de cada capítulo para el estudiante. RN-02: el capítulo 1 siempre está disponible;
// los demás se desbloquean al completar el anterior (RN-01).
async function estadosDe(estudianteId: string, capituloIds: string[]) {
  const progreso = await progresoDe(estudianteId, capituloIds);
  let anteriorCompletado = true;
  return capituloIds.map((id) => {
    const p = progreso.get(id);
    const estado: EstadoCapitulo = p?.estado ?? (anteriorCompletado ? 'disponible' : 'bloqueado');
    anteriorCompletado = estado === 'completado';
    return { id, estado, estrellas: p?.estrellas ?? null };
  });
}

// GET /storylines/{id}: la storyline con el estado del estudiante en cada capítulo
export async function obtenerStoryline(usuarioId: string, rol: string, storylineId: string) {
  const storyline = await repo.obtenerStoryline(storylineId, true);
  if (!storyline) throw new AppError(404, 'NO_ENCONTRADO', 'La storyline no existe.');

  // Docentes y administradores solo consultan: no tienen estado por capítulo
  if (rol !== 'estudiante') return storyline;

  const estados = await estadosDe(usuarioId, storyline.capitulos.map((c: { id: string }) => c.id));
  const nivelEstudiante = await repo.nivelDelEstudiante(usuarioId);
  const capitulos = storyline.capitulos.map((c: { id: string }, i: number) => ({
    ...c,
    estado: estados[i].estado,
    estrellas: estados[i].estrellas,
  }));
  return { ...storyline, capitulos, recomendada: storyline.nivelMCER === nivelEstudiante };
}

// GET /capitulos/{id}: escenas y actividades listas para jugar (sin respuestas)
export async function obtenerCapitulo(usuarioId: string, rol: string, capituloId: string) {
  const capitulo = await repo.obtenerCapituloPublicado(capituloId);
  if (!capitulo) throw new AppError(404, 'NO_ENCONTRADO', 'El capítulo no existe.');

  if (rol !== 'estudiante')
    throw new AppError(403, 'ROL_NO_PERMITIDO', 'Solo los estudiantes pueden jugar capítulos.');

  // RN-01: un capítulo bloqueado no se puede abrir
  const ids = await repo.idsCapitulosDeStoryline(capitulo.storylineId);
  const estados = await estadosDe(usuarioId, ids);
  const estado = estados[ids.indexOf(capituloId)].estado;
  if (estado === 'bloqueado')
    throw new AppError(403, 'CAPITULO_BLOQUEADO', 'Aprueba el capítulo anterior para desbloquear este.');

  const escenas = await repo.escenasConActividades(capituloId);
  return {
    ...capitulo,
    escenas,
    // TEMPORAL: la escena, el puntaje y las estrellas reales vendrán del progreso de I3
    progreso: {
      estudianteId: usuarioId,
      capituloId,
      estado,
      escenaActual: null,
      puntaje: null,
      estrellas: null,
      completadoEn: null,
    },
  };
}

// La usa grupos (I4) para validar asignaciones y mostrar el título.
// Devuelve null si el capítulo no existe; "publicado" dice si su storyline ya está publicada.
export async function resumenCapitulo(capituloId: string) {
  return repo.resumenCapitulo(capituloId);
}

// POST /admin/storylines: crea la storyline como borrador, con todo su contenido
export async function crearStoryline(datos: repo.StorylineNueva) {
  if (await repo.existeTitulo(datos.titulo))
    throw new AppError(409, 'CONFLICTO', 'Ya existe una storyline con ese título.');
  const id = await repo.crearStorylineCompleta(datos);
  return repo.obtenerStoryline(id, false);
}

// PATCH /admin/storylines/{id}: edita datos generales o publica
export async function actualizarStoryline(storylineId: string, cambios: Record<string, unknown>) {
  const actual = await repo.obtenerStoryline(storylineId, false);
  if (!actual) throw new AppError(404, 'NO_ENCONTRADO', 'La storyline no existe.');

  if (typeof cambios.titulo === 'string' && (await repo.existeTitulo(cambios.titulo, storylineId)))
    throw new AppError(409, 'CONFLICTO', 'Ya existe una storyline con ese título.');

  // Para publicar, cada capítulo necesita al menos una escena (RN-09)
  if (cambios.publicada === true && (await repo.contarCapitulosSinEscenas(storylineId)) > 0)
    throw new AppError(409, 'CONFLICTO', 'La storyline no se puede publicar porque tiene capítulos sin escenas.');

  await repo.actualizarStoryline(storylineId, cambios);
  return repo.obtenerStoryline(storylineId, false);
}