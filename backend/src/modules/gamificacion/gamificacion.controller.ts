import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './gamificacion.service.js';

// Convierte un parámetro de query en entero, o avisa qué campo está mal (igual que en capitulos)
function entero(valor: unknown, campo: string, min: number, max: number, porDefecto: number) {
  if (valor === undefined) return porDefecto;
  const n = Number(valor);
  if (typeof valor !== 'string' || !Number.isInteger(n) || n < min || n > max)
    throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [
      { campo, mensaje: `Debe ser un entero entre ${min} y ${max}.` },
    ]);
  return n;
}

// POST /actividades/{actividadId}/pista
export async function pedirPista(req: Request, res: Response) {
  res.json(await service.pedirPista(req.usuario!.sub, String(req.params.actividadId)));
}

// GET /usuarios/me/insignias
export async function misInsignias(req: Request, res: Response) {
  const pagina = entero(req.query.pagina, 'pagina', 1, 1_000_000, 1);
  const limite = entero(req.query.limite, 'limite', 1, 100, 20);
  res.json(await service.misInsignias(req.usuario!.sub, pagina, limite));
}

// GET /insignias
export async function listarInsignias(_req: Request, res: Response) {
  res.json(await service.todasLasInsignias());
}