import { useState } from 'react';
import type { Insignia } from '../tiposJuego';

const EMOJI: Record<string, string> = {
  PRIMER_CAPITULO: '📖',
  TRES_CAPITULOS: '📚',
  PUNTAJE_PERFECTO: '🎯',
  SIN_PISTAS: '💪',
  RACHA_3_DIAS: '🔥',
  RACHA_7_DIAS: '📅',
  XP_500: '⭐',
};

export function IconoInsignia({ insignia, apagada = false }: { insignia: Insignia; apagada?: boolean }) {
  const [cargo, setCargo] = useState(false);
  return (
    <span className={`insignia-icono ${apagada ? 'insignia-apagada' : ''}`} aria-hidden="true">
      {!cargo && (EMOJI[insignia.criterio] ?? '🏅')}
      <img src={insignia.iconoUrl} alt="" onLoad={() => setCargo(true)} style={cargo ? undefined : { display: 'none' }} />
    </span>
  );
}