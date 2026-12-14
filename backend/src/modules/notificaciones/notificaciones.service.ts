// Service de notificaciones. Otros módulos crean avisos llamando a las funciones "notificar...";
// nunca escriben en la tabla directamente.
import { AppError } from '../../shared/errores.js';
import * as repo from './notificaciones.repository.js';
import type { FilaNotificacion } from './notificaciones.repository.js';

const aNotificacion = (f: FilaNotificacion) => ({
  id: f.id,
  tipo: f.tipo,
  titulo: f.titulo,
  mensaje: f.mensaje,
  datos: f.datos,
  leida: f.leida,
  creadaEn: f.creadaEn,
});

// GET /notificaciones
export async function listar(usuarioId: string, leida: boolean | null, pagina: number, limite: number) {
  const { filas, total, noLeidas } = await repo.listar(usuarioId, leida, limite, (pagina - 1) * limite);
  return {
    datos: filas.map(aNotificacion),
    noLeidas,
    paginacion: { pagina, limite, total, totalPaginas: Math.ceil(total / limite) },
  };
}

// PATCH /notificaciones/{notificacionId}
export async function marcar(usuarioId: string, notificacionId: string, leida: boolean) {
  const fila = await repo.marcar(usuarioId, notificacionId, leida);
  // Si es de otro usuario también responde 404, para no revelar que existe
  if (!fila) throw new AppError(404, 'NO_ENCONTRADO', 'La notificación no existe.');
  return aNotificacion(fila);
}

// POST /notificaciones/leer-todas
export const marcarTodasLeidas = (usuarioId: string) => repo.marcarTodasLeidas(usuarioId);

// ---------------------------------------------------------------------
// Para otros módulos
// ---------------------------------------------------------------------

type DatosAsignacion = {
  grupoId: string;
  grupoNombre: string;
  asignacionId: string;
  capituloId: string;
  capituloTitulo: string;
  capituloNumero: number;
  storylineTitulo: string;
  fechaLimite: string;
};

// Un aviso para cada estudiante del grupo cuando el docente asigna un capítulo
export async function notificarAsignacionNueva(estudianteIds: string[], d: DatosAsignacion) {
  await repo.crearParaVarios(
    estudianteIds,
    'asignacion_nueva',
    'Nuevo capítulo asignado',
    `Tu docente asignó "Cap. ${d.capituloNumero}: ${d.capituloTitulo}" (${d.storylineTitulo}) en el grupo "${d.grupoNombre}".`,
    {
      grupoId: d.grupoId,
      asignacionId: d.asignacionId,
      capituloId: d.capituloId,
      fechaLimite: d.fechaLimite,
    },
  );
}
