// Tipos del módulo de notificaciones (Integrante 4). Siguen los esquemas del swagger.
import type { Paginacion } from './tiposGrupos';

export interface Notificacion {
  id: string;
  tipo: 'asignacion_nueva';
  titulo: string;
  mensaje: string | null;
  datos: { grupoId?: string; asignacionId?: string; capituloId?: string; fechaLimite?: string };
  leida: boolean;
  creadaEn: string;
}

export interface ListaNotificaciones {
  datos: Notificacion[];
  noLeidas: number;
  paginacion: Paginacion;
}
