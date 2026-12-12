

export type Rol = 'estudiante' | 'docente' | 'administrador';

export type NivelMCER = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export interface Perfil {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
  avatarUrl: string | null;
  fechaRegistro: string;
  // Solo estudiante
  nivelMCER?: NivelMCER | null;
  xp?: number;
  nivelJugador?: number;
  monedas?: number;
  rachaActual?: number;
  mejorRacha?: number;
  ultimoDiaActivo?: string | null;
  escudos?: number;
  capitulosCompletados?: number;
  insigniasObtenidas?: number;
  institucion?: string | null;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  tipo: string;
  expiraEn: number;
}

export interface AuthResponse {
  usuario: Perfil;
  tokens: Tokens;
}

export type Vista =
  | 'catalogo' | 'storyline' | 'pruebaNivel' | 'insignias' | 'unirseGrupo'
  | 'misGrupos' | 'carga' | 'perfil' | 'jugarCapitulo'
  | 'detalleGrupo' | 'progresoGrupo' | 'progresoEstudiante';

export type Params = { storylineId?: string; capituloId?: string; grupoId?: string; estudianteId?: string };

export type Navegar = (vista: Vista, params?: Params) => void;