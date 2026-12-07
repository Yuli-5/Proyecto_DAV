// Service de nivelacion: prueba de nivel (RF-04) y recomendaciones (RN-06)
import { AppError } from '../../shared/errores.js';
import { storylinesRecomendadas } from '../capitulos/capitulos.service.js';
import * as repo from './nivelacion.repository.js';

const NIVELES = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export type RespuestaEnviada = { preguntaId: string; respuesta: string | string[] };

const normalizar = (v: unknown) => String(v).trim().toLowerCase();

// Una respuesta es correcta si coincide con la esperada (texto o lista ordenada), sin importar mayúsculas
function esCorrecta(esperada: string | string[], dada: string | string[] | undefined) {
  if (dada === undefined) return false; // sin responder = incorrecta
  if (Array.isArray(esperada))
    return Array.isArray(dada) && dada.length === esperada.length && esperada.every((x, i) => normalizar(x) === normalizar(dada[i]));
  return typeof dada === 'string' && normalizar(esperada) === normalizar(dada);
}

// Regla del nivel: se avanza nivel por nivel (A1 → C2) mientras el estudiante acierte al menos la mitad
// de las preguntas de ese nivel; el primero que no alcanza corta la cadena. El mínimo es A1.
function asignarNivel(banco: { id: string; nivelMCER: string }[], correctas: Set<string>) {
  let nivel = 'A1';
  for (const n of NIVELES) {
    const delNivel = banco.filter((p) => p.nivelMCER === n);
    if (delNivel.length === 0) break;
    const aciertos = delNivel.filter((p) => correctas.has(p.id)).length;
    if (aciertos * 2 < delNivel.length) break;
    nivel = n;
  }
  return nivel;
}

// POST /pruebas-nivel: crea la prueba, o devuelve la que ya está en curso (200 en vez de 201)
export async function iniciarPrueba(estudianteId: string, rol: string) {
  if (rol !== 'estudiante') throw new AppError(403, 'ROL_NO_PERMITIDO', 'Solo los estudiantes hacen la prueba de nivel.');

  const enCurso = await repo.pruebaEnCurso(estudianteId);
  const prueba = enCurso ?? (await repo.crearPrueba(estudianteId));
  return { status: enCurso ? 200 : 201, prueba: { ...prueba, preguntas: await repo.preguntasParaResponder() } };
}

// POST /pruebas-nivel/{id}/respuestas: califica, guarda el nivel y recomienda storylines
export async function enviarRespuestas(estudianteId: string, rol: string, pruebaId: string, respuestas: RespuestaEnviada[]) {
  if (rol !== 'estudiante') throw new AppError(403, 'ROL_NO_PERMITIDO', 'Solo los estudiantes hacen la prueba de nivel.');

  const prueba = await repo.obtenerPrueba(pruebaId);
  if (!prueba) throw new AppError(404, 'NO_ENCONTRADO', 'La prueba no existe.');
  if (prueba.estudianteId !== estudianteId) throw new AppError(403, 'PROHIBIDO', 'Esta prueba es de otro estudiante.');
  if (prueba.estado === 'completada') throw new AppError(409, 'CONFLICTO', 'Esta prueba ya fue enviada.');

  const banco = await repo.preguntasParaCalificar();
  const porId = new Map(banco.map((p) => [p.id, p]));

  const vistas = new Set<string>();
  const dadas = new Map<string, string | string[]>();
  respuestas.forEach((r, i) => {
    if (!porId.has(r.preguntaId))
      throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [{ campo: `respuestas[${i}].preguntaId`, mensaje: 'La pregunta no pertenece a la prueba.' }]);
    if (vistas.has(r.preguntaId))
      throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [{ campo: `respuestas[${i}].preguntaId`, mensaje: 'La pregunta está repetida.' }]);
    vistas.add(r.preguntaId);
    dadas.set(r.preguntaId, r.respuesta);
  });

  const correctas = new Set(banco.filter((p) => esCorrecta(p.respuestaCorrecta, dadas.get(p.id))).map((p) => p.id));
  const puntaje = Math.round((correctas.size / banco.length) * 100); // las sin responder cuentan como incorrectas
  const nivel = asignarNivel(banco, correctas);

  const completada = await repo.completarPrueba(pruebaId, puntaje, nivel);
  if (!completada) throw new AppError(409, 'CONFLICTO', 'Esta prueba ya fue enviada.');
  await repo.guardarNivelEstudiante(estudianteId, nivel);

  return { ...completada, storylinesRecomendadas: await storylinesRecomendadas(nivel) };
}