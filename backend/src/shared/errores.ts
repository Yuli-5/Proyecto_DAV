import type { NextFunction, Request, Response } from 'express';

// Error con el formato "Error" de endpoints.yaml: { codigo, mensaje, detalles? }
//   throw new AppError(404, 'NO_ENCONTRADO', 'El usuario no existe.');
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public codigo: string,
    mensaje: string,
    public detalles?: { campo: string; mensaje: string }[],
  ) {
    super(mensaje);
  }
}

// Va después de todas las rutas: una URL que no existe responde JSON en vez de HTML
export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ codigo: 'NO_ENCONTRADO', mensaje: 'Recurso no encontrado.' });
}

// Va al final de todo. Express 5 manda aquí también los errores de las funciones async.
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ codigo: err.codigo, mensaje: err.message, detalles: err.detalles });
    return;
  }
  // express.json() no pudo leer el cuerpo de la petición
  if ((err as { type?: string }).type === 'entity.parse.failed') {
    res.status(400).json({ codigo: 'VALIDACION', mensaje: 'El cuerpo no es un JSON válido.' });
    return;
  }
  console.error(err);
  res.status(500).json({ codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado.' });
}
