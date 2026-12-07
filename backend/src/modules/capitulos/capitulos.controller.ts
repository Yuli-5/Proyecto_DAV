// Controller de capitulos: lee la petición HTTP, valida y llama al service
import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './capitulos.service.js';

const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Convierte un parámetro de query en entero, o avisa qué campo está mal
function entero(valor: unknown, campo: string, min: number, max: number, porDefecto: number) {
  if (valor === undefined) return porDefecto;
  const n = Number(valor);
  if (typeof valor !== 'string' || !Number.isInteger(n) || n < min || n > max)
    throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [
      { campo, mensaje: `Debe ser un entero entre ${min} y ${max}.` },
    ]);
  return n;
}

// GET /storylines
export async function listarStorylines(req: Request, res: Response) {
  const { nivelMCER, tema } = req.query;

  if (nivelMCER !== undefined && (typeof nivelMCER !== 'string' || !NIVELES.includes(nivelMCER)))
    throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [
      { campo: 'nivelMCER', mensaje: `Debe ser uno de: ${NIVELES.join(', ')}.` },
    ]);
  if (tema !== undefined && typeof tema !== 'string')
    throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [{ campo: 'tema', mensaje: 'Debe ser texto.' }]);

  const consulta = {
    nivelMCER: (nivelMCER as string | undefined) ?? null,
    tema: (tema as string | undefined) ?? null,
    pagina: entero(req.query.pagina, 'pagina', 1, 1_000_000, 1),
    limite: entero(req.query.limite, 'limite', 1, 100, 20),
  };
  res.json(await service.listarStorylines(req.usuario!.sub, consulta));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /storylines/{storylineId}
export async function obtenerStoryline(req: Request, res: Response) {
  const id = String(req.params.storylineId);
  // Un id mal formado no puede existir: 404 en vez de dejar que la base lance un error
  if (!UUID.test(id)) throw new AppError(404, 'NO_ENCONTRADO', 'La storyline no existe.');
  const { sub, rol } = req.usuario!;
  res.json(await service.obtenerStoryline(sub, rol, id));
}

// GET /capitulos/{capituloId}
export async function obtenerCapitulo(req: Request, res: Response) {
  const id = String(req.params.capituloId);
  if (!UUID.test(id)) throw new AppError(404, 'NO_ENCONTRADO', 'El capítulo no existe.');
  const { sub, rol } = req.usuario!;
  res.json(await service.obtenerCapitulo(sub, rol, id));
}