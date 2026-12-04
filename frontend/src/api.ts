// Cliente de la API: agrega el token, lo renueva cuando expira y convierte los errores en ApiError
import type { Tokens } from './tipos';

const BASE = '/api/v1';
const CLAVE_ACCESS = 'linguarena.accessToken';
const CLAVE_REFRESH = 'linguarena.refreshToken';

// Se dispara cuando la sesión ya no se puede renovar; App escucha este evento y vuelve al inicio
export const EVENTO_SESION_EXPIRADA = 'linguarena:sesion-expirada';

export class ApiError extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensaje: string,
    public detalles?: { campo: string; mensaje: string }[],
  ) {
    super(mensaje);
    this.name = 'ApiError';
  }

  // El mensaje del backend más sus detalles, listo para mostrar en un <Alert>
  mensajeCompleto() {
    if (!this.detalles?.length) return this.message;
    return `${this.message} ${this.detalles.map((d) => d.mensaje).join(' ')}`;
  }
}

// ---------------------------------------------------------------------
// Tokens en localStorage
// ---------------------------------------------------------------------

export const obtenerAccessToken = () => localStorage.getItem(CLAVE_ACCESS);
export const obtenerRefreshToken = () => localStorage.getItem(CLAVE_REFRESH);

export function guardarTokens(tokens: Pick<Tokens, 'accessToken' | 'refreshToken'>) {
  localStorage.setItem(CLAVE_ACCESS, tokens.accessToken);
  localStorage.setItem(CLAVE_REFRESH, tokens.refreshToken);
}

export function limpiarTokens() {
  localStorage.removeItem(CLAVE_ACCESS);
  localStorage.removeItem(CLAVE_REFRESH);
}

// ---------------------------------------------------------------------
// Renovación del token
// ---------------------------------------------------------------------

// Si varias peticiones reciben 401 a la vez, todas esperan esta misma promesa (un solo /auth/refresh)
let renovacionEnCurso: Promise<boolean> | null = null;

function renovarTokens(): Promise<boolean> {
  renovacionEnCurso ??= (async () => {
    const refreshToken = obtenerRefreshToken();
    if (!refreshToken) return false;
    try {
      const res = await fetch(`${BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      guardarTokens(await res.json());
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    renovacionEnCurso = null;
  });
  return renovacionEnCurso;
}

// ---------------------------------------------------------------------
// api<T>(ruta, opciones)
// ---------------------------------------------------------------------

type Opciones = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown; // se manda como JSON
};

// Ejemplo: const perfil = await api<Perfil>('/usuarios/me');
//          await api('/grupos', { method: 'POST', body: { nombre: '3A' } });
export async function api<T = unknown>(ruta: string, opciones: Opciones = {}, esReintento = false): Promise<T> {
  const tokenUsado = obtenerAccessToken();
  const headers: Record<string, string> = {};
  if (opciones.body !== undefined) headers['Content-Type'] = 'application/json';
  if (tokenUsado) headers.Authorization = `Bearer ${tokenUsado}`;

  let res: Response;
  try {
    res = await fetch(BASE + ruta, {
      method: opciones.method ?? 'GET',
      headers,
      body: opciones.body !== undefined ? JSON.stringify(opciones.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor.');
  }

  // Token vencido: renovar una vez y repetir la petición (no aplica a /auth/*, como un login fallido)
  if (res.status === 401 && !esReintento && !ruta.startsWith('/auth/') && obtenerRefreshToken()) {
    // Si otra petición ya renovó el token mientras esta esperaba, solo se repite
    const yaRenovado = obtenerAccessToken() !== tokenUsado;
    if (yaRenovado || (await renovarTokens())) return api<T>(ruta, opciones, true);

    limpiarTokens();
    window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
  }

  if (res.status === 204) return undefined as T;

  const datos = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      datos?.codigo ?? 'ERROR',
      datos?.mensaje ?? 'Ocurrió un error inesperado.',
      datos?.detalles,
    );
  }
  return datos as T;
}
