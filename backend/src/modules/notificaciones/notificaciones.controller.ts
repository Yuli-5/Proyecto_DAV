// Controller de notificaciones: lee la petición HTTP, valida y llama al service
import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './notificaciones.service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const invalido = (campo: string, mensaje: string) =>
  new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [{ campo, mensaje }]);

// Convierte un parámetro de query en entero, o avisa qué campo está mal
function entero(valor: unknown, campo: string, min: number, max: number, porDefecto: number) {
  if (valor === undefined) return porDefecto;
  const n = Number(valor);
  if (typeof valor !== 'string' || !Number.isInteger(n) || n < min || n > max)
    throw invalido(campo, `Debe ser un entero entre ${min} y ${max}.`);
  return n;
}

// GET /notificaciones?leida=true|false&pagina=&limite=
export async function listar(req: Request, res: Response) {
  const { leida } = req.query;
  if (leida !== undefined && leida !== 'true' && leida !== 'false') throw invalido('leida', 'Debe ser true o false.');
  const pagina = entero(req.query.pagina, 'pagina', 1, 1_000_000, 1);
  const limite = entero(req.query.limite, 'limite', 1, 100, 20);
  res.json(await service.listar(req.usuario!.sub, leida === undefined ? null : leida === 'true', pagina, limite));
}

// PATCH /notificaciones/{notificacionId}   body: { leida: boolean }
export async function marcar(req: Request, res: Response) {
  const id = String(req.params.notificacionId);
  // Un id mal formado no puede existir: 404 en vez de dejar que la base lance un error
  if (!UUID.test(id)) throw new AppError(404, 'NO_ENCONTRADO', 'La notificación no existe.');
  const { leida } = req.body ?? {};
  if (typeof leida !== 'boolean') throw invalido('leida', 'Debe ser true o false.');
  res.json(await service.marcar(req.usuario!.sub, id, leida));
}

// POST /notificaciones/leer-todas
export async function leerTodas(req: Request, res: Response) {
  await service.marcarTodasLeidas(req.usuario!.sub);
  res.status(204).send();
}
