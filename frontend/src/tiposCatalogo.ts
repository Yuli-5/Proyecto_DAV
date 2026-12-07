// Tipos de catálogo, storylines y prueba de nivel
import type { NivelMCER } from './tipos';

export interface StorylineResumen {
  id: string;
  titulo: string;
  tema: string;
  nivelMCER: NivelMCER;
  descripcion?: string;
  portadaUrl?: string | null;
  publicada?: boolean;
  totalCapitulos: number;
  recomendada?: boolean;
}

export interface Paginacion {
  pagina: number;
  limite: number;
  total: number;
  totalPaginas: number;
}

export interface ListaStorylines {
  datos: StorylineResumen[];
  paginacion: Paginacion;
}

export type EstadoCapitulo = 'bloqueado' | 'disponible' | 'en_curso' | 'completado';

export interface CapituloResumen {
  id: string;
  numero: number;
  titulo: string;
  puntajeMinimo: number;
  // Solo vienen cuando consulta un estudiante
  estado?: EstadoCapitulo;
  estrellas?: number | null;
}

export interface Personaje {
  id?: string;
  nombre: string;
  descripcion?: string;
  avatarUrl?: string | null;
}

export interface StorylineDetalle extends StorylineResumen {
  personajes: Personaje[];
  capitulos: CapituloResumen[];
}

export interface OpcionPregunta {
  clave: string;
  texto: string;
}

export interface PreguntaNivel {
  id: string;
  tipo: 'vocabulario' | 'comprension' | 'escucha' | 'escritura' | 'pronunciacion';
  enunciado: string;
  contexto?: string | null;
  audioUrl?: string | null;
  opciones?: OpcionPregunta[] | null;
}

export interface PruebaNivel {
  id: string;
  fecha: string;
  estado: 'en_curso' | 'completada';
  puntaje?: number | null;
  nivelAsignado?: NivelMCER | null;
  preguntas?: PreguntaNivel[];
  storylinesRecomendadas?: StorylineResumen[];
}
