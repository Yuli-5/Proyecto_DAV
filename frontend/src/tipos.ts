// Tipos compartidos del frontend (siguen los esquemas de backend/endpoints.yaml)

export type Rol = 'estudiante' | 'docente' | 'administrador';

export type NivelMCER = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

// "PerfilUsuario": los campos de estudiante y de docente solo vienen según el rol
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
  // Solo docente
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
  | 'misGrupos' | 'carga' | 'perfil';

export type Params = { storylineId?: string; capituloId?: string };

export type Navegar = (vista: Vista, params?: Params) => void;