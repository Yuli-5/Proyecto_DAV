import { AppError } from '../../shared/errores.js';
import * as gamificacion from '../gamificacion/gamificacion.service.js';
import * as repo from './progreso.repository.js';
import type { FilaProgreso } from './progreso.repository.js';

export type Estado = 'bloqueado' | 'disponible' | 'en_curso' | 'completado';
export type ModoActividad = 'opcion_unica' | 'texto_libre' | 'ordenar' | 'emparejar';
export type Opcion = { clave: string; texto: string; lado?: 'izquierda' | 'derecha' };
export type Respuesta = string | string[];
export type ActividadContenido = {
  id: string;
  tipo: string;
  enunciado: string;
  opciones: Opcion[] | null;
  audioUrl: string | null;
  costoPista: number;
  xp: number;
  respuestaCorrecta: Respuesta; 
  explicacion: string; 
  pista: string | null; 
};
type CapituloBase = { id: string; storylineId: string; numero: number; titulo: string; puntajeMinimo: number };
export type CapituloContenido = CapituloBase & {
  escenas: (Record<string, any> & { id: string; orden: number; actividades: ActividadContenido[] })[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esUuid = (v: string) => UUID.test(v);

const BLOQUEADO = () => new AppError(403, 'CAPITULO_BLOQUEADO', 'Aprueba el capítulo anterior para desbloquear este.');


// Cómo se juega la actividad, según la forma de sus opciones y su respuesta correcta:
export function modoDe(a: Pick<ActividadContenido, 'opciones' | 'respuestaCorrecta'>): ModoActividad {
  if (!a.opciones?.length) return 'texto_libre';
  if (Array.isArray(a.respuestaCorrecta)) return a.opciones.some((o) => o.lado) ? 'emparejar' : 'ordenar';
  return 'opcion_unica';
}

// Capítulo completo (con respuestas correctas) o null si no existe
export async function leerCapitulo(capituloId: string): Promise<CapituloContenido | null> {
  if (!esUuid(capituloId)) return null;
  const capitulo = await repo.leerCapitulo(capituloId);
  if (!capitulo) return null;
  const [escenas, actividades] = await Promise.all([repo.leerEscenas(capituloId), repo.leerActividades(capituloId)]);
  return {
    ...capitulo,
    escenas: escenas.map((e) => ({
      ...e,
      actividades: actividades
        .filter((a) => a.escenaId === e.id)
        .map(({ escenaId: _e, ...a }) => ({ ...a, explicacion: a.explicacion ?? '' }) as ActividadContenido),
    })) as CapituloContenido['escenas'],
  };
}

export async function buscarActividad(actividadId: string) {
  if (!esUuid(actividadId)) return null;
  const capituloId = await repo.capituloDeActividad(actividadId);
  const capitulo = capituloId ? await leerCapitulo(capituloId) : null;
  for (const escena of capitulo?.escenas ?? []) {
    const actividad = escena.actividades.find((a) => a.id === actividadId);
    if (actividad) return { actividad, escenaOrden: escena.orden, capitulo: capitulo! };
  }
  return null;
}

export function aProgreso(estudianteId: string, capituloId: string, estado: Estado, fila?: FilaProgreso | null) {
  return {
    estudianteId,
    capituloId,
    estado,
    escenaActual: fila?.escena_actual ?? null,
    puntaje: fila?.puntaje ?? null,
    estrellas: fila?.estrellas ?? null,
    completadoEn: fila?.completado_en ?? null,
  };
}


export async function estadoCapitulo(estudianteId: string, capitulo: Pick<CapituloBase, 'id' | 'storylineId' | 'numero'>) {
  const fila = await repo.leerProgreso(estudianteId, capitulo.id);
  if (fila) return { estado: fila.estado as Estado, fila };
  if (capitulo.numero <= 1) return { estado: 'disponible' as Estado, fila };

  const anteriorId = await repo.capituloPorNumero(capitulo.storylineId, capitulo.numero - 1);
  if (!anteriorId) return { estado: 'disponible' as Estado, fila };
  const anterior = await repo.leerProgreso(estudianteId, anteriorId);
  return { estado: (anterior?.completado_en ? 'disponible' : 'bloqueado') as Estado, fila };
}

// 403 si está bloqueado y 409 si no está en curso. La usa también gamificacion antes de cobrar una pista.
export async function verificarCapituloEnCurso(estudianteId: string, capitulo: CapituloBase, mensajeNoIniciado: string) {
  const { estado, fila } = await estadoCapitulo(estudianteId, capitulo);
  if (estado === 'bloqueado') throw BLOQUEADO();
  if (estado !== 'en_curso' || !fila) throw new AppError(409, 'CAPITULO_NO_INICIADO', mensajeNoIniciado);
  return fila;
}

// Progreso guardado de varios estudiantes en varios capítulos. Un par que no aparece nunca se inició.
export async function progresoDe(estudianteIds: string[], capituloIds: string[]) {
  const filas = await repo.leerProgresos(estudianteIds, capituloIds);
  return filas.map((f) => aProgreso(f.estudiante_id, f.capitulo_id, f.estado, f));
}



// Texto libre: sin mayúsculas, acentos, puntuación ni espacios de más
const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const normalizarPar = (par: string) =>
  par
    .split('-')
    .map((p) => p.trim().toLowerCase())
    .join('-');

export function corregir(actividad: Pick<ActividadContenido, 'opciones' | 'respuestaCorrecta'>, respuesta: Respuesta) {
  const correcta = actividad.respuestaCorrecta;
  switch (modoDe(actividad)) {
    case 'opcion_unica':
      return typeof respuesta === 'string' && respuesta.trim() === correcta;
    case 'texto_libre': {
      if (typeof respuesta !== 'string') return false;
      const aceptadas = Array.isArray(correcta) ? correcta : [correcta]; // puede haber varias respuestas válidas
      return aceptadas.some((r) => normalizar(r) === normalizar(respuesta));
    }
    case 'ordenar':
      return Array.isArray(respuesta) && Array.isArray(correcta) && respuesta.join('\u0000') === correcta.join('\u0000');
    case 'emparejar': {
      // El orden de los pares no importa
      if (!Array.isArray(respuesta) || !Array.isArray(correcta) || respuesta.length !== correcta.length) return false;
      const a = respuesta.map(normalizarPar).sort();
      const b = correcta.map(normalizarPar).sort();
      return a.every((par, i) => par === b[i]);
    }
  }
}

export const estrellasDe = (puntaje: number) => (puntaje >= 90 ? 3 : puntaje >= 75 ? 2 : 1);


// GET /capitulos/{capituloId} (temporal, es de Integrante 2): "CapituloJuego" sin respuestas
export async function capituloParaJugar(estudianteId: string, capituloId: string) {
  const capitulo = await leerCapitulo(capituloId);
  if (!capitulo) throw new AppError(404, 'NO_ENCONTRADO', 'El capítulo no existe.');
  const { estado, fila } = await estadoCapitulo(estudianteId, capitulo);
  if (estado === 'bloqueado') throw BLOQUEADO();

  return {
    id: capitulo.id,
    storylineId: capitulo.storylineId,
    numero: capitulo.numero,
    titulo: capitulo.titulo,
    puntajeMinimo: capitulo.puntajeMinimo,
    escenas: capitulo.escenas.map(({ actividades, ...escena }) => ({
      ...escena,
      actividades: actividades.map(({ respuestaCorrecta, explicacion: _e, pista: _p, ...a }) => ({
        ...a,
        modo: modoDe({ opciones: a.opciones, respuestaCorrecta }),
      })),
    })),
    progreso: aProgreso(estudianteId, capitulo.id, estado, fila),
  };
}

// GET /storylines/{storylineId}: "Storyline" con el estado de cada capítulo
export async function storylineConEstados(estudianteId: string, storylineId: string) {
  const storyline = esUuid(storylineId) ? await repo.leerStoryline(storylineId) : null;
  if (!storyline) throw new AppError(404, 'NO_ENCONTRADO', 'La storyline no existe.');
  const [personajes, capitulos] = await Promise.all([repo.leerPersonajes(storylineId), repo.leerCapitulosDeStoryline(storylineId)]);
  const conEstado = [];
  for (const c of capitulos) {
    const { estado, fila } = await estadoCapitulo(estudianteId, c);
    conEstado.push({ id: c.id, numero: c.numero, titulo: c.titulo, puntajeMinimo: c.puntajeMinimo, estado, estrellas: fila?.estrellas ?? null });
  }
  return { ...storyline, personajes, capitulos: conEstado };
}

// POST /capitulos/{capituloId}/inicio: 201 si empieza (o repite), 200 si ya estaba en curso
export async function iniciar(estudianteId: string, capituloId: string) {
  const capitulo = await leerCapitulo(capituloId);
  if (!capitulo) throw new AppError(404, 'NO_ENCONTRADO', 'El capítulo no existe.');
  const { estado, fila } = await estadoCapitulo(estudianteId, capitulo);
  if (estado === 'bloqueado') throw BLOQUEADO();
  if (estado === 'en_curso') return { creado: false, progreso: aProgreso(estudianteId, capitulo.id, estado, fila) };

  const nueva = await repo.iniciarPartida(estudianteId, capitulo.id);
  return { creado: true, progreso: aProgreso(estudianteId, capitulo.id, 'en_curso', nueva) };
}

// POST /actividades/{actividadId}/intentos: corrige, guarda el intento y la escena, y suma XP
// solo si es el primer intento y es correcto (RN-03)
export async function responder(estudianteId: string, actividadId: string, respuesta: Respuesta) {
  const encontrada = await buscarActividad(actividadId);
  if (!encontrada) throw new AppError(404, 'NO_ENCONTRADO', 'La actividad no existe.');
  const { actividad, escenaOrden, capitulo } = encontrada;
  const fila = await verificarCapituloEnCurso(estudianteId, capitulo, 'Inicia el capítulo antes de responder sus actividades.');

  const modo = modoDe(actividad);
  if ((modo === 'ordenar' || modo === 'emparejar') !== Array.isArray(respuesta))
    throw new AppError(400, 'VALIDACION', 'Uno o más campos son inválidos.', [
      { campo: 'respuesta', mensaje: Array.isArray(respuesta) ? 'Esta actividad espera un texto.' : 'Esta actividad espera una lista.' },
    ]);

  const previos = await repo.intentosPrevios(estudianteId, actividad.id, fila.partida);
  const numeroIntento = previos.n + 1;
  const esCorrecta = corregir(actividad, respuesta);
  const intento = await repo.guardarIntento({
    estudianteId,
    actividadId: actividad.id,
    capituloId: capitulo.id,
    partida: fila.partida,
    respuesta,
    esCorrecta,
    usoPista: previos.usoPista,
    numeroIntento,
  });
  const escenaActual = await repo.guardarEscena(estudianteId, capitulo.id, escenaOrden);

  const cuentaParaPuntaje = numeroIntento === 1;
  const xpGanada = cuentaParaPuntaje && esCorrecta ? actividad.xp : 0;
  const estudiante = await gamificacion.registrarActividad(estudianteId, xpGanada);

  return {
    intento,
    respuestaCorrecta: actividad.respuestaCorrecta,
    explicacion: actividad.explicacion,
    cuentaParaPuntaje,
    xpGanada,
    estudiante,
    escenaActual,
  };
}

// POST /capitulos/{capituloId}/finalizacion: puntaje con los primeros intentos, estrellas,
// recompensas (solo la primera vez que se aprueba) y desbloqueo del siguiente capítulo
export async function finalizar(estudianteId: string, capituloId: string) {
  const capitulo = await leerCapitulo(capituloId);
  if (!capitulo) throw new AppError(404, 'NO_ENCONTRADO', 'El capítulo no existe.');
  const fila = await verificarCapituloEnCurso(estudianteId, capitulo, 'Este capítulo no está en curso.');

  const actividadIds = capitulo.escenas.flatMap((e) => e.actividades.map((a) => a.id));
  const primeros = await repo.primerosIntentos(estudianteId, capitulo.id, fila.partida);
  const respondidas = new Set(primeros.map((p) => p.actividadId));
  const faltan = actividadIds.filter((id) => !respondidas.has(id)).length;
  if (faltan > 0)
    throw new AppError(409, 'CAPITULO_INCOMPLETO', `Falta${faltan === 1 ? '' : 'n'} ${faltan} actividad${faltan === 1 ? '' : 'es'} por responder.`);

  const correctas = primeros.filter((p) => actividadIds.includes(p.actividadId) && p.esCorrecta).length;
  const puntaje = actividadIds.length ? Math.round((100 * correctas) / actividadIds.length) : 100;
  const aprobado = puntaje >= capitulo.puntajeMinimo;
  const estrellas = aprobado ? estrellasDe(puntaje) : null;
  const usoPista = primeros.some((p) => p.usoPistaEnPartida);
  const primeraAprobacion = aprobado && !fila.completado_en;
  const nivelAnterior = (await gamificacion.estadoEstudiante(estudianteId)).nivelJugador;

  const progreso = await repo.cerrarPartida(estudianteId, capitulo.id, aprobado, puntaje, estrellas);
  const recompensas = primeraAprobacion
    ? (await gamificacion.darRecompensas(estudianteId, capitulo.id, puntaje)).recompensas
    : { xp: 0, monedas: 0 };

  let siguienteCapitulo: { capituloId: string; estado: Estado } | null = null;
  const siguienteId = await repo.capituloPorNumero(capitulo.storylineId, capitulo.numero + 1);
  if (siguienteId) {
    if (aprobado) await repo.desbloquear(estudianteId, siguienteId);
    const { estado } = await estadoCapitulo(estudianteId, { id: siguienteId, storylineId: capitulo.storylineId, numero: capitulo.numero + 1 });
    siguienteCapitulo = { capituloId: siguienteId, estado };
  }

  const insigniasNuevas = await gamificacion.otorgarInsignias(estudianteId, {
    aprobado,
    puntaje,
    usoPista,
    capitulosAprobados: await repo.contarAprobados(estudianteId),
  });
  const estudiante = await gamificacion.estadoEstudiante(estudianteId);

  return {
    progreso: aProgreso(estudianteId, capitulo.id, progreso.estado, progreso),
    aprobado,
    puntaje,
    estrellas,
    recompensas,
    nivelJugador: { anterior: nivelAnterior, actual: estudiante.nivelJugador, subioNivel: estudiante.nivelJugador > nivelAnterior },
    estudiante,
    siguienteCapitulo,
    insigniasNuevas,
  };
}
