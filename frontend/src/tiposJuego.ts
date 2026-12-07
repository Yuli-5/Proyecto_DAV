export type EstadoCapitulo = 'bloqueado' | 'disponible' | 'en_curso' | 'completado';
export type ModoActividad = 'opcion_unica' | 'texto_libre' | 'ordenar' | 'emparejar';
export type Respuesta = string | string[];

export interface Opcion {
  clave: string;
  texto: string;
  lado?: 'izquierda' | 'derecha'; // solo en emparejar
}

// "ActividadJuego"
export interface ActividadJuego {
  id: string;
  tipo: 'vocabulario' | 'comprension' | 'escucha' | 'escritura' | 'pronunciacion';
  modo: ModoActividad;
  enunciado: string;
  opciones: Opcion[] | null;
  audioUrl: string | null;
  costoPista: number;
  xp: number;
}

// "EscenaJuego"
export interface EscenaJuego {
  id: string;
  orden: number;
  tipo: 'narracion' | 'dialogo';
  texto: string;
  personajeId: string | null;
  imagenUrl: string | null;
  videoUrl?: string | null;
  audioUrl: string | null;
  actividades: ActividadJuego[];
}

// "ProgresoCapitulo"
export interface ProgresoCapitulo {
  estudianteId: string;
  capituloId: string;
  estado: EstadoCapitulo;
  escenaActual: number | null;
  puntaje: number | null;
  estrellas: number | null;
  completadoEn: string | null;
}

// "CapituloJuego"
export interface CapituloJuego {
  id: string;
  storylineId: string;
  numero: number;
  titulo: string;
  puntajeMinimo: number;
  escenas: EscenaJuego[];
  progreso: ProgresoCapitulo;
}

// "EstadoEstudiante"
export interface EstadoEstudiante {
  xp: number;
  nivelJugador: number;
  monedas: number;
  rachaActual: number;
  mejorRacha: number;
  escudos: number;
}

// "ResultadoIntento"
export interface ResultadoIntento {
  intento: { id: string; esCorrecta: boolean; usoPista: boolean; numeroIntento: number; respuesta: Respuesta };
  respuestaCorrecta: Respuesta;
  explicacion: string;
  cuentaParaPuntaje: boolean;
  xpGanada: number;
  estudiante: EstadoEstudiante;
  escenaActual: number;
}

// "PistaEntregada"
export interface PistaEntregada {
  actividadId: string;
  pista: string;
  costo: number;
  monedasRestantes: number;
  yaPedida: boolean;
}

// "Insignia" y "LogroObtenido"
export interface Insignia {
  id: string;
  nombre: string;
  descripcion: string;
  criterio: string;
  iconoUrl: string;
}

export interface LogroObtenido {
  estudianteId: string;
  insignia: Insignia;
  fechaObtencion: string;
}

export interface ListaLogros {
  datos: LogroObtenido[];
  paginacion: { pagina: number; limite: number; total: number; totalPaginas: number };
}

export interface ResultadoFinalizacion {
  progreso: ProgresoCapitulo;
  aprobado: boolean;
  puntaje: number;
  estrellas: number | null;
  recompensas: { xp: number; monedas: number };
  nivelJugador: { anterior: number; actual: number; subioNivel: boolean };
  estudiante: EstadoEstudiante;
  siguienteCapitulo: { capituloId: string; estado: EstadoCapitulo } | null;
  insigniasNuevas: LogroObtenido[];
}