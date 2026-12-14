// Tipos y ayudas del módulo de grupos (Integrante 4). Siguen los esquemas del swagger.

export interface Paginacion {
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
}

export interface Grupo {
  id: string;
  nombre: string;
  seccion: string | null;
  codigoInvitacion?: string; // solo lo ve el docente dueño
  docenteId: string;
  totalEstudiantes: number;
}

export interface ListaGrupos {
  datos: Grupo[];
  paginacion: Paginacion;
}

export interface Asignacion {
  id: string;
  grupoId: string;
  capituloId: string;
  fechaLimite: string;
  fechaCreacion: string;
  capitulo?: { storylineId: string; storylineTitulo: string; numero: number; titulo: string };
}

export interface ListaAsignaciones {
  datos: Asignacion[];
  paginacion: Paginacion;
}

export type EstadoCapitulo = 'bloqueado' | 'disponible' | 'en_curso' | 'completado';

export interface AvanceAsignacion {
  asignacionId: string;
  capituloId: string;
  titulo: string;
  fechaLimite: string;
  estado: EstadoCapitulo;
  puntaje: number | null;
  estrellas: number | null;
  completadoEn: string | null;
  aTiempo: boolean | null;
}

export interface ProgresoEstudianteGrupo {
  estudianteId: string;
  nombre: string;
  nivelMCER: string | null;
  nivelJugador: number;
  rachaActual: number;
  ultimoDiaActivo: string | null;
  capitulosCompletados: number;
  asignaciones: AvanceAsignacion[];
}

export interface ResumenAsignacion {
  asignacionId: string;
  capituloId: string;
  titulo: string;
  fechaLimite: string;
  completaron: number;
  enCurso: number;
  sinIniciar: number;
  porcentajeCompletado: number;
  puntajePromedio: number | null;
}

export interface ProgresoGrupo {
  grupoId: string;
  totalEstudiantes: number;
  asignaciones: ResumenAsignacion[];
  estudiantes: ProgresoEstudianteGrupo[];
  paginacion: Paginacion;
}

// Para el formulario de asignar capítulo
export interface StorylineResumen {
  id: string;
  titulo: string;
  nivelMCER: string;
}
export interface CapituloResumen {
  id: string;
  numero: number;
  titulo: string;
}

export const formatoFecha = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString('es-HN', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

// Una fecha sin hora (DATE de la base) se muestra como dd/mm/aaaa, sin que la zona horaria la corra de día
export const formatoDia = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');

export const ETIQUETA_ESTADO: Record<EstadoCapitulo, string> = {
  bloqueado: 'Bloqueado',
  disponible: 'Sin iniciar',
  en_curso: 'En curso',
  completado: 'Completado',
};
