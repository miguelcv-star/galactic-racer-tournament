import { characterRule } from './scoring'
import type { CharacterRule, Tournament } from './types'

export const CHARACTER_RULES: Record<CharacterRule, { label: string; help: string }> = {
  winner: { label: 'Personaje ganador no repite', help: 'Quien gana con un personaje no vuelve a sumar victoria con él en este torneo.' },
  once: { label: 'Cada personaje, una sola gira', help: 'Un piloto no repite personaje, gane o no, hasta haber usado todos los de ese tipo; entonces vuelven a estar disponibles.' },
  fixed: { label: 'Mismo personaje en todo el torneo', help: 'Cada piloto corre todas las giras con el personaje de su primera gira (uno para speeder y otro para pod).' },
  exclusive: { label: 'Sin compartir personaje en la gira', help: 'En una misma gira, dos pilotos no pueden usar el mismo personaje.' },
  free: { label: 'Libre', help: 'Sin restricciones: se puede repetir y ganar varias veces con el mismo personaje.' },
}

/** Las reglas de un torneo ya creado, en frases cortas. */
export function rulesSummary(t: Tournament): { label: string; value: string }[] {
  const rule = CHARACTER_RULES[characterRule(t)]
  return [
    { label: 'Duración', value: t.targetWins ? `Hasta que alguien gane ${t.targetWins} giras` : `${t.giraCount} giras` },
    { label: 'Gana', value: t.targetWins ? 'Quien llegue primero a la meta' : t.criterion === 'wins' ? 'Quien gane más giras' : 'Quien sume más puntos' },
    ...(t.suddenDeath
      ? [{ label: 'Muerte súbita', value: `El torneo se cierra cuando nadie puede alcanzar al líder${t.racesPerGira ? ` (máximo ${t.racesPerGira} carreras por gira)` : ''}` }]
      : []),
    { label: 'Vehículos', value: t.vehicle === 'pod' ? 'Solo podracing' : t.vehicle === 'speeder' ? 'Solo speeders' : 'Cualquiera' },
    { label: 'Personajes', value: `${rule.label}. ${rule.help}` },
    { label: 'Registro', value: t.entryMode === 'final' ? 'Solo el final de la gira' : 'Carrera por carrera' },
    { label: 'Puntos', value: (t.entryMode === 'final' ? t.giraPoints : t.racePoints).join(', ') },
    { label: 'Bonos', value: `${t.giraBonus} por gira ganada · ${t.tournamentBonus} por torneo ganado` },
  ]
}
