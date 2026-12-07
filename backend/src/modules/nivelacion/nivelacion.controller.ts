// Controller de nivelacion: lee la petición HTTP, valida y llama al service
import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './nivelacion.service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /pruebas-nivel
export async function iniciarPrueba(req: Request, res: Response) {
  const { sub, rol } = req.usuario!;
  const { status, prueba } = await service.iniciarPrueba(sub, rol);
  res.status(status).json(prueba);
}

// POST /pruebas-nivel/{pruebaId}/respuestas
export async function enviarRespuestas(req: Request, res: Response) {
  const pruebaId = String(req.params.pruebaId);
  if (!UUID.test(pruebaId)) throw new AppError(404, 'NO_ENCONTRADO', 'La prueba no existe.');

  const lista = req.body?.respuestas;
  const detalles: { campo: string; mensaje: string }[] = [];
  if (!Array.isArray(lista) || lista.length === 0) {
    detalles.push({ campo: 'respuestas', mensaje: 'Debe enviar al menos una respuesta.' });
  } else {
    lista.forEach((r: any, i: number) => {
      if (typeof r?.preguntaId !== 'string' || !UUID.test(r.preguntaId))
        detalles.push({ campo: `respuestas[${i}].preguntaId`, mensaje: 'Debe ser un id válido.' });
      const ok =
        (typeof r?.respuesta === 'string' && r.respuesta.length <= 500) ||
        (Array.isArray(r?.respuesta) && r.respuesta.length > 0 && r.respuesta.every((x: unknown) => typeof x === 'string'));
      if (!ok) detalles.push({ campo: `respuestas[${i}].respuesta`, mensaje: 'Debe ser un texto o una lista de textos.' });
    });
  }
  if (detalles.length) throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', detalles);

  const { sub, rol } = req.usuario!;
  res.json(await service.enviarRespuestas(sub, rol, pruebaId, lista));
}