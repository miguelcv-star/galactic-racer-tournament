import { giraOutcomes, giraResults, giraScores, tournamentChampions } from './scoring'
import type { League } from './types'

export interface PlayerStats {
  races: number
  wins: number
  podiums: number
  dnf: number
  averagePosition: number | null
  giraWins: number
  tournamentWins: number
  characters: { id: string; used: number; wins: number }[]
}

/** seasonId null = histórico completo. */
const tournamentsIn = (league: League, seasonId: string | null) =>
  league.tournaments
    .filter((t) => !seasonId || t.seasonId === seasonId)
    .sort((a, b) => a.createdAt - b.createdAt)

export function playerStats(league: League, playerId: string, seasonId: string | null): PlayerStats {
  const stats: PlayerStats = {
    races: 0, wins: 0, podiums: 0, dnf: 0, averagePosition: null,
    giraWins: 0, tournamentWins: 0, characters: [],
  }
  const characters = new Map<string, { id: string; used: number; wins: number }>()
  let sum = 0
  let finished = 0
  for (const t of tournamentsIn(league, seasonId)) {
    if (!t.playerIds.includes(playerId)) continue
    if (tournamentChampions(t, league.giras).includes(playerId)) stats.tournamentWins++
    for (const { gira, winnerId, voided } of giraOutcomes(t, league.giras)) {
      const won = winnerId === playerId && !voided
      if (won) stats.giraWins++
      const id = gira.characters[playerId]
      if (id) {
        const c = characters.get(id) ?? { id, used: 0, wins: 0 }
        c.used++
        if (won) c.wins++
        characters.set(id, c)
      }
      for (const result of giraResults(t, gira)) {
        if (!(playerId in result)) continue
        const position = result[playerId]
        stats.races++
        if (position === 0) { stats.dnf++; continue }
        finished++
        sum += position
        if (position === 1) stats.wins++
        if (position <= 3) stats.podiums++
      }
    }
  }
  stats.averagePosition = finished ? sum / finished : null
  stats.characters = [...characters.values()].sort((a, b) => b.used - a.used || b.wins - a.wins)
  return stats
}

/** Cuántas veces a quedó delante de b y viceversa. Un abandono pierde contra quien terminó. */
export function headToHead(league: League, a: string, b: string, seasonId: string | null) {
  let aAhead = 0
  let bAhead = 0
  for (const t of tournamentsIn(league, seasonId)) {
    for (const gira of league.giras.filter((g) => g.tournamentId === t.id)) {
      for (const r of giraResults(t, gira)) {
        if (!(a in r) || !(b in r)) continue
        const pa = r[a] || Infinity
        const pb = r[b] || Infinity
        if (pa < pb) aAhead++
        else if (pb < pa) bAhead++
      }
    }
  }
  return { aAhead, bAhead }
}

/** Puntos acumulados (carreras + bonos) después de cada gira. */
export function pointsTimeline(league: League, seasonId: string | null) {
  const totals: Record<string, number> = {}
  /** positions: puestos de cada piloto en las carreras de esa gira (0 = abandono). */
  const steps: { label: string; totals: Record<string, number>; positions: Record<string, number[]> }[] = []
  for (const t of tournamentsIn(league, seasonId)) {
    const outcomes = giraOutcomes(t, league.giras)
    const champions = tournamentChampions(t, league.giras)
    outcomes.forEach(({ gira, winnerId, voided }, i) => {
      for (const [id, points] of Object.entries(giraScores(t, gira))) {
        totals[id] = (totals[id] ?? 0) + points
      }
      if (winnerId && !voided) totals[winnerId] += t.giraBonus
      if (i === outcomes.length - 1) champions.forEach((id) => (totals[id] += t.tournamentBonus))
      const positions = Object.fromEntries(t.playerIds.map((id) =>
        [id, giraResults(t, gira).filter((r) => id in r).map((r) => r[id])]))
      steps.push({ label: `${t.name} · gira ${gira.order}`, totals: { ...totals }, positions })
    })
  }
  return steps
}
