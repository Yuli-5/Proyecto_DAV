// Controller de progreso: lee la petición HTTP, valida y llama al service. 
import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './progreso.service.js';

function validarRespuesta(respuesta: unknown): service.Respuesta {
  const esTexto = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= 500;
  if (esTexto(respuesta)) return respuesta;
  if (Array.isArray(respuesta) && respuesta.length > 0 && respuesta.every(esTexto)) return respuesta;
  throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [
    { campo: 'respuesta', mensaje: 'Es obligatorio: un texto (máx. 500) o una lista de textos.' },
  ]);
}

// GET /storylines/{storylineId} (temporal hasta que Integrante 2 lo tenga)
export async function obtenerStoryline(req: Request, res: Response) {
  res.json(await service.storylineConEstados(req.usuario!.sub, String(req.params.storylineId)));
}

// GET /capitulos/{capituloId} (temporal hasta que Integrante 2 lo tenga)
export async function obtenerCapitulo(req: Request, res: Response) {
  res.json(await service.capituloParaJugar(req.usuario!.sub, String(req.params.capituloId)));
}

// POST /capitulos/{capituloId}/inicio
export async function iniciarCapitulo(req: Request, res: Response) {
  const { creado, progreso } = await service.iniciar(req.usuario!.sub, String(req.params.capituloId));
  res.status(creado ? 201 : 200).json(progreso);
}

// POST /actividades/{actividadId}/intentos
export async function responderActividad(req: Request, res: Response) {
  const respuesta = validarRespuesta(req.body?.respuesta);
  res.status(201).json(await service.responder(req.usuario!.sub, String(req.params.actividadId), respuesta));
}

// POST /capitulos/{capituloId}/finalizacion
export async function finalizarCapitulo(req: Request, res: Response) {
  res.json(await service.finalizar(req.usuario!.sub, String(req.params.capituloId)));
}

