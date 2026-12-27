import { characterRule, goalText, majority, modeOf, RACES_PER_GIRA, type Mode } from './scoring'
import type { CharacterRule, Tournament } from './types'

export const CHARACTER_RULES: Record<CharacterRule, { label: string; help: string }> = {
  winner: { label: 'Personaje ganador no repite', help: 'Quien gana con un personaje no vuelve a sumar victoria con él en este torneo.' },
  once: { label: 'Cada personaje, una sola gira', help: 'Un piloto no repite personaje, gane o no, hasta haber usado todos los de ese tipo; entonces vuelven a estar disponibles.' },
  fixed: { label: 'Mismo personaje en todo el torneo', help: 'Cada piloto corre todas las giras con el personaje de su primera gira (uno para speeder y otro para pod).' },
  exclusive: { label: 'Sin compartir personaje en la gira', help: 'En una misma gira, dos pilotos no pueden usar el mismo personaje.' },
  free: { label: 'Libre', help: 'Sin restricciones: se puede repetir y ganar varias veces con el mismo personaje.' },
}

const MODE_LABELS: Record<Mode, string> = {
  giras: 'Número de giras', target: 'Meta de victorias', margin: 'Ventaja de N',
  crown: 'Doble corona', streak: 'Racha', sets: 'Por sets',
}

function howToWin(t: Tournament): string {
  switch (modeOf(t)) {
    case 'target': return `Gana el primer piloto que llegue a ${t.targetWins} giras ganadas. No hay un número fijo de giras.`
    case 'margin': return `Hay que llegar a ${t.targetWins} giras ganadas y además sacar ${t.winMargin} victorias de ventaja al segundo. Mientras no haya esa ventaja, se siguen corriendo giras.`
    case 'streak': return `Gana el primero que consiga ${t.streak} giras seguidas. Una gira que gana otro, o que no gana nadie, corta la racha.`
    case 'sets': return `Cada set es al mejor de ${t.sets!.giras} giras (se lo lleva quien gane ${majority(t.sets!.giras)}) y el torneo al mejor de ${t.sets!.count} sets (gana quien consiga ${majority(t.sets!.count)}).`
    case 'crown': {
      const unit = t.crown!.by === 'wins' ? 'giras ganadas' : 'puntos (carreras y bonos de gira)'
      return `Gana el primero que consiga ${t.crown!.target} ${unit} en podracing y también ${t.crown!.target} en speeders.`
    }
    default:
      return `Se corren ${t.giraCount} giras y gana quien ${t.criterion === 'wins' ? 'gane más giras' : 'sume más puntos'}.`
  }
}

function tieBreak(t: Tournament): string | null {
  if (modeOf(t) === 'giras') {
    const order = t.criterion === 'wins' ? 'los puntos' : 'las giras ganadas'
    return `Deciden ${order}, después la cantidad de primeros puestos, segundos, etc. Si todo es igual, se comparte el título.`
  }
  if (t.crown?.by === 'points') return 'Si dos pilotos completan la corona en la misma gira, gana el de más puntos sumando ambos vehículos; si empatan, se comparte.'
  return null
}

/** Las reglas de un torneo ya creado, explicadas por completo. */
export function rulesSummary(t: Tournament): { label: string; value: string }[] {
  const rule = CHARACTER_RULES[characterRule(t)]
  const final = t.entryMode === 'final'
  const table = (final ? t.giraPoints : t.racePoints).map((p, i) => `${i + 1}.º ${p}`).join(' · ')
  const tie = tieBreak(t)
  return [
    { label: 'Modo', value: MODE_LABELS[modeOf(t)] },
    { label: 'Cómo se gana el torneo', value: howToWin(t) },
    {
      label: 'Cómo se gana una gira',
      value: t.allOrNothing
        ? `Todo o nada: solo gana quien llegue 1.º en la última de las ${RACES_PER_GIRA} carreras, y solo ese piloto suma puntos. Si ninguno llega 1.º, nadie suma nada.`
        : `La gana el piloto de la liga mejor clasificado en la última de las ${RACES_PER_GIRA} carreras, aunque no llegue 1.º.`,
    },
    { label: 'Vehículos', value: t.vehicle === 'pod' ? 'Solo podracing.' : t.vehicle === 'speeder' ? 'Solo speeders.' : 'Podracing o speeders, a elección en cada gira.' },
    { label: 'Personajes', value: `${rule.label}. ${rule.help}` },
    { label: 'Qué se anota', value: final ? 'Solo las posiciones de la carrera final de cada gira.' : `Las posiciones de las ${RACES_PER_GIRA} carreras de cada gira; todas suman puntos.` },
    { label: final ? 'Puntos por posición final' : 'Puntos por posición en cada carrera', value: table },
    { label: 'Bonos', value: `${t.giraBonus} puntos por gira ganada y ${t.tournamentBonus} por ganar el torneo.` },
    ...(t.suddenDeath
      ? [{ label: 'Muerte súbita', value: 'El torneo se cierra antes si ya nadie puede alcanzar ni empatar al líder.' }]
      : []),
    ...(tie ? [{ label: 'Empates', value: tie }] : []),
  ]
}

/** Resumen de una línea para las listas. */
export const shortRules = (t: Tournament) => [
  MODE_LABELS[modeOf(t)],
  goalText(t),
  t.allOrNothing && 'Todo o nada',
  t.vehicle === 'pod' ? 'Solo podracing' : t.vehicle === 'speeder' ? 'Solo speeders' : null,
  CHARACTER_RULES[characterRule(t)].label,
].filter(Boolean).join(' · ')
