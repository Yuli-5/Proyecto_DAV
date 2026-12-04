import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from './errores.js';

export type Rol = 'estudiante' | 'docente' | 'administrador';

// Lo que va dentro del token de acceso. sid = id de la sesión (el dispositivo).
export type SesionToken = { sub: string; rol: Rol; sid: string };

// Después de autenticar, req.usuario tiene la sesión
declare global {
  namespace Express {
    interface Request {
      usuario?: SesionToken;
    }
  }
}

// Exige "Authorization: Bearer <accessToken>"
//   router.get('/usuarios/me', autenticar, ...)
export function autenticar(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  try {
    req.usuario = jwt.verify(token ?? '', process.env.JWT_SECRET!) as SesionToken;
    next();
  } catch {
    next(new AppError(401, 'NO_AUTENTICADO', 'Token ausente o expirado.'));
  }
}

// Deja pasar solo a los roles indicados. Va después de autenticar.
//   router.post('/algo', autenticar, requireRol('docente'), ...)
export function requireRol(...roles: Rol[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.usuario) return next(new AppError(401, 'NO_AUTENTICADO', 'Token ausente o expirado.'));
    if (!roles.includes(req.usuario.rol))
      return next(new AppError(403, 'ROL_NO_PERMITIDO', `Este recurso es solo para: ${roles.join(', ')}.`));
    next();
  };
}
