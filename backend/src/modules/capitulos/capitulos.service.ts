// Service de capitulos: reglas de negocio (RN-06, RN-09)
import * as repo from './capitulos.repository.js';

export type ConsultaCatalogo = { nivelMCER: string | null; tema: string | null; pagina: number; limite: number };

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