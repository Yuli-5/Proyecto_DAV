// Controller de capitulos: lee la petición HTTP, valida y llama al service
import type { Request, Response } from 'express';
import { AppError } from '../../shared/errores.js';
import * as service from './capitulos.service.js';

const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const TIPOS_ACTIVIDAD = ['vocabulario', 'comprension', 'escucha', 'escritura', 'pronunciacion'];
const TIPOS_ESCENA = ['narracion', 'dialogo'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Detalle = { campo: string; mensaje: string };

const esTexto = (v: unknown): v is string => typeof v === 'string';
const esObjeto = (v: unknown): v is Record<string, any> => typeof v === 'object' && v !== null && !Array.isArray(v);
const esEntero = (v: unknown, min: number, max = Number.MAX_SAFE_INTEGER): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

function lanzarSiHayErrores(detalles: Detalle[]) {
  if (detalles.length) throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', detalles);
}

// ---------------------------------------------------------------------
// Catálogo, storyline y capítulo
// ---------------------------------------------------------------------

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

// ---------------------------------------------------------------------
// Carga y publicación (administrador)
// ---------------------------------------------------------------------

// Texto opcional: si viene, debe ser texto o null
function textoOpcional(v: unknown, campo: string, d: Detalle[], max = 2000): string | null {
  if (v === undefined || v === null) return null;
  if (!esTexto(v) || v.length > max) {
    d.push({ campo, mensaje: `Debe ser texto de hasta ${max} caracteres.` });
    return null;
  }
  return v;
}

function validarActividad(a: unknown, ruta: string, d: Detalle[]): service.StorylineNueva['capitulos'][0]['escenas'][0]['actividades'][0] | null {
  if (!esObjeto(a)) {
    d.push({ campo: ruta, mensaje: 'Debe ser un objeto.' });
    return null;
  }
  const antes = d.length;
  if (!TIPOS_ACTIVIDAD.includes(a.tipo)) d.push({ campo: `${ruta}.tipo`, mensaje: `Debe ser uno de: ${TIPOS_ACTIVIDAD.join(', ')}.` });
  if (!esTexto(a.enunciado) || !a.enunciado.trim()) d.push({ campo: `${ruta}.enunciado`, mensaje: 'Es obligatorio.' });
  if (a.costoPista !== undefined && !esEntero(a.costoPista, 0)) d.push({ campo: `${ruta}.costoPista`, mensaje: 'Debe ser un entero mayor o igual a 0.' });
  if (!esEntero(a.xp, 0)) d.push({ campo: `${ruta}.xp`, mensaje: 'Es obligatorio y debe ser un entero mayor o igual a 0.' });

  // opciones: nulas (texto libre o audio) o una lista de { clave, texto } con claves únicas
  let opciones: { clave: string; texto: string }[] | null = null;
  if (a.opciones !== undefined && a.opciones !== null) {
    const lista = a.opciones;
    const clavesVistas = new Set<string>();
    if (!Array.isArray(lista) || lista.length === 0) {
      d.push({ campo: `${ruta}.opciones`, mensaje: 'Debe ser una lista con al menos una opción, o null.' });
    } else {
      lista.forEach((o: unknown, i: number) => {
        if (!esObjeto(o) || !esTexto(o.clave) || !o.clave || !esTexto(o.texto) || !o.texto) {
          d.push({ campo: `${ruta}.opciones[${i}]`, mensaje: 'Cada opción necesita clave y texto.' });
        } else if (clavesVistas.has(o.clave)) {
          d.push({ campo: `${ruta}.opciones[${i}].clave`, mensaje: 'La clave está repetida.' });
        } else {
          clavesVistas.add(o.clave);
        }
      });
      opciones = lista as { clave: string; texto: string }[];
    }
  }

  // respuestaCorrecta: texto/clave, o lista ordenada (emparejar u ordenar)
  const r = a.respuestaCorrecta;
  const respuestaValida = esTexto(r) ? r.trim() !== '' : Array.isArray(r) && r.length > 0 && r.every((x: unknown) => esTexto(x) && x !== '');
  if (!respuestaValida) {
    d.push({ campo: `${ruta}.respuestaCorrecta`, mensaje: 'Es obligatoria: un texto o una lista de textos.' });
  } else if (opciones) {
    const claves = new Set(opciones.map((o) => o.clave));
    const dadas: string[] = Array.isArray(r) ? r : [r];
    if (!dadas.every((x) => claves.has(x))) d.push({ campo: `${ruta}.respuestaCorrecta`, mensaje: 'Debe usar claves que existan en opciones.' });
  }

  const explicacion = textoOpcional(a.explicacion, `${ruta}.explicacion`, d);
  const pista = textoOpcional(a.pista, `${ruta}.pista`, d);
  const audioUrl = textoOpcional(a.audioUrl, `${ruta}.audioUrl`, d);
  if (d.length > antes) return null;

  return { tipo: a.tipo, enunciado: a.enunciado.trim(), audioUrl, opciones, respuestaCorrecta: r, explicacion, pista, costoPista: a.costoPista ?? 0, xp: a.xp };
}

function validarEscena(e: unknown, ruta: string, nombresPersonajes: Set<string>, d: Detalle[]) {
  if (!esObjeto(e)) {
    d.push({ campo: ruta, mensaje: 'Debe ser un objeto.' });
    return null;
  }
  const antes = d.length;
  if (!esEntero(e.orden, 1)) d.push({ campo: `${ruta}.orden`, mensaje: 'Debe ser un entero desde 1.' });
  if (!TIPOS_ESCENA.includes(e.tipo)) d.push({ campo: `${ruta}.tipo`, mensaje: `Debe ser uno de: ${TIPOS_ESCENA.join(', ')}.` });
  if (!esTexto(e.texto) || !e.texto.trim()) d.push({ campo: `${ruta}.texto`, mensaje: 'Es obligatorio.' });

  // En los diálogos habla un personaje que debe existir en la propia storyline
  let personaje: string | null = null;
  if (e.personaje !== undefined && e.personaje !== null) {
    if (!esTexto(e.personaje) || !nombresPersonajes.has(e.personaje))
      d.push({ campo: `${ruta}.personaje`, mensaje: 'Debe ser el nombre de un personaje de esta storyline.' });
    else personaje = e.personaje;
  }
  if (e.tipo === 'dialogo' && personaje === null && !d.some((x) => x.campo === `${ruta}.personaje`))
    d.push({ campo: `${ruta}.personaje`, mensaje: 'Las escenas de diálogo necesitan un personaje.' });

  const imagenUrl = textoOpcional(e.imagenUrl, `${ruta}.imagenUrl`, d);
  const audioUrl = textoOpcional(e.audioUrl, `${ruta}.audioUrl`, d);

  const actividades: NonNullable<ReturnType<typeof validarActividad>>[] = [];
  if (e.actividades !== undefined && !Array.isArray(e.actividades)) {
    d.push({ campo: `${ruta}.actividades`, mensaje: 'Debe ser una lista.' });
  } else {
    (e.actividades ?? []).forEach((a: unknown, i: number) => {
      const act = validarActividad(a, `${ruta}.actividades[${i}]`, d);
      if (act) actividades.push(act);
    });
  }
  if (d.length > antes) return null;
  return { orden: e.orden as number, tipo: e.tipo as string, texto: (e.texto as string).trim(), imagenUrl, audioUrl, personaje, actividades };
}

// Valida el cuerpo completo de POST /admin/storylines y lo deja con la forma que usa el service
function validarStoryline(body: unknown): service.StorylineNueva {
  const d: Detalle[] = [];
  const b = esObjeto(body) ? body : {};

  if (!esTexto(b.titulo) || !b.titulo.trim() || b.titulo.length > 120) d.push({ campo: 'titulo', mensaje: 'Es obligatorio (hasta 120 caracteres).' });
  if (!esTexto(b.tema) || !b.tema.trim() || b.tema.length > 60) d.push({ campo: 'tema', mensaje: 'Es obligatorio (hasta 60 caracteres).' });
  if (!NIVELES.includes(b.nivelMCER)) d.push({ campo: 'nivelMCER', mensaje: `Debe ser uno de: ${NIVELES.join(', ')}.` });
  const descripcion = textoOpcional(b.descripcion, 'descripcion', d, 5000);
  const portadaUrl = textoOpcional(b.portadaUrl, 'portadaUrl', d);

  const personajes: service.StorylineNueva['personajes'] = [];
  const nombres = new Set<string>();
  if (b.personajes !== undefined && !Array.isArray(b.personajes)) {
    d.push({ campo: 'personajes', mensaje: 'Debe ser una lista.' });
  } else {
    (b.personajes ?? []).forEach((p: unknown, i: number) => {
      if (!esObjeto(p) || !esTexto(p.nombre) || !p.nombre.trim() || p.nombre.length > 60) {
        d.push({ campo: `personajes[${i}].nombre`, mensaje: 'Es obligatorio (hasta 60 caracteres).' });
      } else if (nombres.has(p.nombre)) {
        d.push({ campo: `personajes[${i}].nombre`, mensaje: 'El nombre está repetido en la storyline.' });
      } else {
        nombres.add(p.nombre);
        personajes.push({
          nombre: p.nombre,
          descripcion: textoOpcional(p.descripcion, `personajes[${i}].descripcion`, d),
          avatarUrl: textoOpcional(p.avatarUrl, `personajes[${i}].avatarUrl`, d),
        });
      }
    });
  }

  const capitulos: service.StorylineNueva['capitulos'] = [];
  if (!Array.isArray(b.capitulos) || b.capitulos.length === 0) {
    d.push({ campo: 'capitulos', mensaje: 'Debe tener al menos un capítulo.' });
  } else {
    b.capitulos.forEach((c: unknown, i: number) => {
      const ruta = `capitulos[${i}]`;
      if (!esObjeto(c)) {
        d.push({ campo: ruta, mensaje: 'Debe ser un objeto.' });
        return;
      }
      // Los capítulos se numeran desde 1, sin saltos
      if (c.numero !== i + 1) d.push({ campo: `${ruta}.numero`, mensaje: `Debe ser ${i + 1}: los capítulos se numeran desde 1, en orden.` });
      if (!esTexto(c.titulo) || !c.titulo.trim() || c.titulo.length > 120) d.push({ campo: `${ruta}.titulo`, mensaje: 'Es obligatorio (hasta 120 caracteres).' });
      if (c.puntajeMinimo !== undefined && !esEntero(c.puntajeMinimo, 0, 100)) d.push({ campo: `${ruta}.puntajeMinimo`, mensaje: 'Debe ser un entero entre 0 y 100.' });

      const escenas: service.StorylineNueva['capitulos'][0]['escenas'] = [];
      const ordenes = new Set<number>();
      if (c.escenas !== undefined && !Array.isArray(c.escenas)) {
        d.push({ campo: `${ruta}.escenas`, mensaje: 'Debe ser una lista.' });
      } else {
        (c.escenas ?? []).forEach((e: unknown, j: number) => {
          const esc = validarEscena(e, `${ruta}.escenas[${j}]`, nombres, d);
          if (!esc) return;
          if (ordenes.has(esc.orden)) d.push({ campo: `${ruta}.escenas[${j}].orden`, mensaje: 'El orden está repetido en el capítulo.' });
          ordenes.add(esc.orden);
          escenas.push(esc);
        });
      }
      capitulos.push({ numero: i + 1, titulo: String(c.titulo ?? '').trim(), puntajeMinimo: c.puntajeMinimo ?? 60, escenas });
    });
  }

  lanzarSiHayErrores(d);
  return { titulo: b.titulo.trim(), tema: b.tema.trim(), nivelMCER: b.nivelMCER, descripcion, portadaUrl, personajes, capitulos };
}

// POST /admin/storylines
export async function crearStoryline(req: Request, res: Response) {
  const datos = validarStoryline(req.body);
  res.status(201).json(await service.crearStoryline(datos));
}

// PATCH /admin/storylines/{storylineId}
export async function actualizarStoryline(req: Request, res: Response) {
  const id = String(req.params.storylineId);
  if (!UUID.test(id)) throw new AppError(404, 'NO_ENCONTRADO', 'La storyline no existe.');

  const b = esObjeto(req.body) ? req.body : {};
  const d: Detalle[] = [];
  const cambios: Record<string, unknown> = {};

  if ('titulo' in b) esTexto(b.titulo) && b.titulo.trim() && b.titulo.length <= 120 ? (cambios.titulo = b.titulo.trim()) : d.push({ campo: 'titulo', mensaje: 'Debe ser texto de hasta 120 caracteres.' });
  if ('tema' in b) esTexto(b.tema) && b.tema.trim() && b.tema.length <= 60 ? (cambios.tema = b.tema.trim()) : d.push({ campo: 'tema', mensaje: 'Debe ser texto de hasta 60 caracteres.' });
  if ('nivelMCER' in b) NIVELES.includes(b.nivelMCER) ? (cambios.nivelMCER = b.nivelMCER) : d.push({ campo: 'nivelMCER', mensaje: `Debe ser uno de: ${NIVELES.join(', ')}.` });
  if ('descripcion' in b) cambios.descripcion = textoOpcional(b.descripcion, 'descripcion', d, 5000);
  if ('portadaUrl' in b) cambios.portadaUrl = textoOpcional(b.portadaUrl, 'portadaUrl', d);
  if ('publicada' in b) typeof b.publicada === 'boolean' ? (cambios.publicada = b.publicada) : d.push({ campo: 'publicada', mensaje: 'Debe ser verdadero o falso.' });

  if (!d.length && Object.keys(cambios).length === 0)
    d.push({ campo: 'cuerpo', mensaje: 'Envía al menos un campo para actualizar.' });
  lanzarSiHayErrores(d);

  res.json(await service.actualizarStoryline(id, cambios));
}