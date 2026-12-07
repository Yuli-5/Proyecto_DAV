import { AppError } from '../../shared/errores.js';
import * as progreso from '../progreso/progreso.service.js';
import * as repo from './gamificacion.repository.js';

// Cada 100 XP se sube un nivel: 0-99 XP = nivel 1, 100-199 XP = nivel 2, ...
export const XP_POR_NIVEL = 100;

export type EstadoEstudiante = {
  xp: number;
  nivelJugador: number;
  monedas: number;
  rachaActual: number;
  mejorRacha: number;
  escudos: number;
};

const NO_ES_ESTUDIANTE = () => new AppError(404, 'NO_ENCONTRADO', 'Estudiante no encontrado.');

export async function estadoEstudiante(estudianteId: string): Promise<EstadoEstudiante> {
  const estado = await repo.leerEstado(estudianteId);
  if (!estado) throw NO_ES_ESTUDIANTE();
  return estado;
}

// Suma XP y actualiza nivel y racha (diagrama de secuencia «Responder una actividad»).
// Los escudos de racha quedan para el siguiente avance (RF-23).
export async function registrarActividad(estudianteId: string, exp: number): Promise<EstadoEstudiante> {
  const estado = await repo.sumarXpYRacha(estudianteId, Math.max(0, Math.round(exp)), XP_POR_NIVEL);
  if (!estado) throw NO_ES_ESTUDIANTE();
  return estado;
}

// Recompensas al aprobar (diagrama de actividad «Dar XP y monedas»): más puntaje, más premio
export function calcularRecompensas(puntaje: number) {
  return { xp: 20 + Math.round(puntaje / 2), monedas: 5 + Math.floor(puntaje / 10) };
}

export async function darRecompensas(estudianteId: string, _capituloId: string, puntaje: number) {
  const recompensas = calcularRecompensas(puntaje);
  await repo.sumarMonedas(estudianteId, recompensas.monedas);
  const estudiante = await registrarActividad(estudianteId, recompensas.xp);
  return { recompensas, estudiante };
}

// Revisa los criterios de las insignias, entrega las que falten (con su XP extra) y devuelve
// las nuevas ("LogroObtenido")
export async function otorgarInsignias(
  estudianteId: string,
  partida: { aprobado: boolean; puntaje: number; usoPista: boolean; capitulosAprobados: number },
) {
  const { xp, rachaActual } = await estadoEstudiante(estudianteId);
  const criterios: string[] = [];
  if (partida.capitulosAprobados >= 1) criterios.push('PRIMER_CAPITULO');
  if (partida.capitulosAprobados >= 3) criterios.push('TRES_CAPITULOS');
  if (partida.aprobado && partida.puntaje === 100) criterios.push('PUNTAJE_PERFECTO');
  if (partida.aprobado && !partida.usoPista) criterios.push('SIN_PISTAS');
  if (rachaActual >= 3) criterios.push('RACHA_3_DIAS');
  if (rachaActual >= 7) criterios.push('RACHA_7_DIAS');
  if (xp >= 500) criterios.push('XP_500');

  const nuevos = await repo.entregarInsignias(estudianteId, criterios);
  const xpExtra = nuevos.reduce((suma, n) => suma + Number(n.xp), 0);
  if (xpExtra > 0) await registrarActividad(estudianteId, xpExtra);
  return nuevos.map(({ xp: _xp, ...logro }) => logro);
}

// POST /actividades/{actividadId}/pista: cobra costoPista (RN-04) y no cobra dos veces
export async function pedirPista(estudianteId: string, actividadId: string) {
  const encontrada = await progreso.buscarActividad(actividadId);
  if (!encontrada) throw new AppError(404, 'NO_ENCONTRADO', 'La actividad no existe.');
  await progreso.verificarCapituloEnCurso(estudianteId, encontrada.capitulo, 'Inicia el capítulo antes de pedir pistas.');

  const { actividad } = encontrada;
  const costo = actividad.pista ? actividad.costoPista : 0;
  const resultado = await repo.comprarPista(estudianteId, actividad.id, costo);
  const { monedas } = await estadoEstudiante(estudianteId);
  if (resultado === 'sin_saldo')
    throw new AppError(409, 'SALDO_INSUFICIENTE', 'No tienes monedas suficientes para esta pista.', [
      { campo: 'monedas', mensaje: `Tienes ${monedas} monedas y la pista cuesta ${costo}.` },
    ]);

  const yaPedida = resultado === 'ya_pedida';
  return {
    actividadId: actividad.id,
    pista: actividad.pista ?? 'Esta actividad no tiene pista.',
    costo: yaPedida ? 0 : costo,
    monedasRestantes: monedas,
    yaPedida,
  };
}

// GET /usuarios/me/insignias ("ListaLogros")
export async function misInsignias(estudianteId: string, pagina: number, limite: number) {
  const [datos, total] = await Promise.all([
    repo.listarLogros(estudianteId, limite, (pagina - 1) * limite),
    repo.contarLogros(estudianteId),
  ]);
  return { datos, paginacion: { pagina, limite, total, totalPaginas: Math.ceil(total / limite) } };
}

export const todasLasInsignias = () => repo.listarInsignias();
