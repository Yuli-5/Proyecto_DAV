// Service de capitulos: reglas de negocio (RN-01, RN-02, RN-06, RN-09)
import { AppError } from '../../shared/errores.js';
import * as repo from './capitulos.repository.js';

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
  const storyline = await repo.obtenerStorylinePublicada(storylineId);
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