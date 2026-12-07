// Controller de grupos: lee la petición HTTP, valida y llama al service
import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './grupos.service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Fecha y hora con zona horaria (date-time del swagger), por ejemplo 2026-12-20T23:59:00-06:00
const FECHA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

type Detalle = { campo: string; mensaje: string };

const esTexto = (v: unknown): v is string => typeof v === 'string';

function lanzarSiHayErrores(detalles: Detalle[]) {
  if (detalles.length) throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', detalles);
}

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

const paginaYLimite = (req: Request) => ({
  pagina: entero(req.query.pagina, 'pagina', 1, 1_000_000, 1),
  limite: entero(req.query.limite, 'limite', 1, 100, 20),
});

// Un id mal formado no puede existir: 404 en vez de dejar que la base lance un error
function idDeRuta(req: Request, parametro: string, mensaje: string) {
  const id = String(req.params[parametro]);
  if (!UUID.test(id)) throw new AppError(404, 'NO_ENCONTRADO', mensaje);
  return id;
}

// POST /grupos
export async function crearGrupo(req: Request, res: Response) {
  const { nombre, seccion } = req.body ?? {};
  const detalles: Detalle[] = [];

  if (!esTexto(nombre) || nombre.trim().length < 2 || nombre.trim().length > 80)
    detalles.push({ campo: 'nombre', mensaje: 'Debe tener entre 2 y 80 caracteres.' });
  if (seccion !== undefined && seccion !== null && (!esTexto(seccion) || seccion.trim().length > 40))
    detalles.push({ campo: 'seccion', mensaje: 'Debe ser texto de hasta 40 caracteres.' });
  lanzarSiHayErrores(detalles);

  const seccionLimpia = esTexto(seccion) && seccion.trim() ? seccion.trim() : null;
  res.status(201).json(await service.crearGrupo(req.usuario!.sub, nombre.trim(), seccionLimpia));
}

// GET /grupos
export async function listarGrupos(req: Request, res: Response) {
  const { pagina, limite } = paginaYLimite(req);
  res.json(await service.listarGrupos(req.usuario!, pagina, limite));
}

// POST /grupos/unirse
export async function unirse(req: Request, res: Response) {
  const { codigoInvitacion } = req.body ?? {};
  if (!esTexto(codigoInvitacion) || !codigoInvitacion.trim() || codigoInvitacion.length > 20)
    throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [
      { campo: 'codigoInvitacion', mensaje: 'Es obligatorio.' },
    ]);
  res.status(201).json(await service.unirse(req.usuario!.sub, codigoInvitacion));
}

// POST /grupos/{grupoId}/asignaciones
export async function asignarCapitulo(req: Request, res: Response) {
  const grupoId = idDeRuta(req, 'grupoId', 'El grupo no existe.');
  const { capituloId, fechaLimite } = req.body ?? {};
  const detalles: Detalle[] = [];

  if (!esTexto(capituloId) || !UUID.test(capituloId))
    detalles.push({ campo: 'capituloId', mensaje: 'Debe ser un id (uuid) de capítulo.' });

  if (!esTexto(fechaLimite) || !FECHA_HORA.test(fechaLimite) || Number.isNaN(Date.parse(fechaLimite)))
    detalles.push({ campo: 'fechaLimite', mensaje: 'Debe ser una fecha y hora con zona horaria, por ejemplo 2026-12-20T23:59:00-06:00.' });
  else if (Date.parse(fechaLimite) <= Date.now())
    detalles.push({ campo: 'fechaLimite', mensaje: 'Debe ser posterior al momento actual.' });
  lanzarSiHayErrores(detalles);

  res.status(201).json(await service.asignarCapitulo(req.usuario!.sub, grupoId, capituloId, fechaLimite));
}

// GET /grupos/{grupoId}/asignaciones
export async function listarAsignaciones(req: Request, res: Response) {
  const grupoId = idDeRuta(req, 'grupoId', 'El grupo no existe.');
  const { pagina, limite } = paginaYLimite(req);
  res.json(await service.listarAsignaciones(req.usuario!, grupoId, pagina, limite));
}

// GET /grupos/{grupoId}/progreso
export async function progresoDelGrupo(req: Request, res: Response) {
  const grupoId = idDeRuta(req, 'grupoId', 'El grupo no existe.');
  const { pagina, limite } = paginaYLimite(req);
  res.json(await service.progresoDelGrupo(req.usuario!.sub, grupoId, pagina, limite));
}

// GET /grupos/{grupoId}/estudiantes/{estudianteId}/progreso
export async function progresoDeUnEstudiante(req: Request, res: Response) {
  const grupoId = idDeRuta(req, 'grupoId', 'El grupo no existe.');
  const estudianteId = idDeRuta(req, 'estudianteId', 'El estudiante no pertenece a este grupo.');
  res.json(await service.progresoDeUnEstudiante(req.usuario!.sub, grupoId, estudianteId));
}
