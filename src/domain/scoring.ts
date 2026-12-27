import type { Character, CharacterRule, Gira, League, Positions, Season, Tournament } from './types'

export const DEFAULT_RACE_POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0]
export const MAX_POSITION = 12

export const scaledPoints = (table: number[], races: number) => table.map((p) => p * races)

export const pointsFor = (table: number[], position: number) =>
  position > 0 ? (table[position - 1] ?? 0) : 0

export interface Row {
  playerId: string
  points: number
  racePoints: number
  bonus: number
  giraWins: number
  tournamentWins: number
  /** finishes[0] = cantidad de primeros puestos, finishes[1] = segundos, etc. */
  finishes: number[]
  rank: number
}

const emptyRow = (playerId: string): Row => ({
  playerId, points: 0, racePoints: 0, bonus: 0, giraWins: 0, tournamentWins: 0,
  finishes: Array(MAX_POSITION).fill(0), rank: 0,
})

/** Las posiciones que puntúan en una gira: sus carreras, o el final. */
export const giraResults = (t: Tournament, g: Gira): Positions[] =>
  t.entryMode === 'final' ? (g.final ? [g.final] : []) : g.races

const tableOf = (t: Tournament) => (t.entryMode === 'final' ? t.giraPoints : t.racePoints)

export function giraScores(t: Tournament, g: Gira): Record<string, number> {
  const scores: Record<string, number> = {}
  for (const id of t.playerIds) {
    scores[id] = giraResults(t, g).reduce((sum, r) => sum + pointsFor(tableOf(t), r[id] ?? 0), 0)
  }
  return scores
}

/** Ganador de la gira entre los jugadores de la liga. null si nadie terminó. */
export function giraWinner(t: Tournament, g: Gira): string | null {
  const results = giraResults(t, g)
  const present = t.playerIds.filter((id) => results.some((r) => (r[id] ?? 0) > 0))
  if (!present.length) return null
  const scores = giraScores(t, g)
  const place = (r: Positions, id: string) => ((r[id] ?? 0) > 0 ? r[id] : Infinity)
  const sorted = [...present].sort((a, b) => {
    if (scores[a] !== scores[b]) return scores[b] - scores[a]
    // Empate: decide la última carrera (y si sigue, las anteriores).
    for (let i = results.length - 1; i >= 0; i--) {
      const pa = place(results[i], a)
      const pb = place(results[i], b)
      if (pa !== pb) return pa < pb ? -1 : 1
    }
    return 0
  })
  return sorted[0]
}

export const characterRule = (t: Tournament): CharacterRule =>
  t.characterRule ?? (t.uniqueWinner === false ? 'free' : 'winner')

/**
 * La modalidad no permite a este piloto correr la gira `draft` con ese personaje.
 * 'winner' nunca bloquea: solo anula la victoria repetida.
 */
export function isBlocked(
  t: Tournament, giras: Gira[], draft: Gira, playerId: string, characterId: string, pool: Character[],
): boolean {
  const others = girasOf(t, giras).filter((g) => g.id !== draft.id)
  switch (characterRule(t)) {
    case 'once':
      // Lo que ya estaba guardado en esta gira sigue valiendo al editarla.
      if (giras.find((g) => g.id === draft.id)?.characters[playerId] === characterId) return false
      return usedThisRound(others, pool, draft.vehicle, playerId).has(characterId)
    case 'fixed': {
      const own = fixedCharacter(t, others, draft.vehicle, playerId)
      return !!own && own !== characterId
    }
    case 'exclusive':
      return t.playerIds.some((p) => p !== playerId && draft.characters[p] === characterId)
    default:
      return false
  }
}

/**
 * Personajes que el piloto ya usó en la ronda actual (modalidad 'once').
 * Cuando los ha usado todos, la ronda se reinicia y vuelven a estar disponibles.
 */
export function usedThisRound(giras: Gira[], pool: Character[], vehicle: Gira['vehicle'], playerId: string): Set<string> {
  const uses = pool.filter((c) => c.vehicle === vehicle)
    .map((c) => ({ id: c.id, times: giras.filter((g) => g.characters[playerId] === c.id).length }))
  const fewest = Math.min(...uses.map((u) => u.times))
  return new Set(uses.filter((u) => u.times > fewest).map((u) => u.id))
}

/** El personaje con el que el piloto ya corrió ese tipo de vehículo en el torneo. */
export const fixedCharacter = (t: Tournament, giras: Gira[], vehicle: Gira['vehicle'], playerId: string): string | undefined =>
  girasOf(t, giras).find((g) => g.vehicle === vehicle && g.characters[playerId])?.characters[playerId]

export interface GiraOutcome {
  gira: Gira
  winnerId: string | null
  /** El ganador repitió personaje: la victoria no cuenta. */
  voided: boolean
}

export function giraOutcomes(t: Tournament, giras: Gira[]): GiraOutcome[] {
  const used = new Map<string, Set<string>>()
  return giras
    .filter((g) => g.tournamentId === t.id)
    .sort((a, b) => a.order - b.order)
    .map((gira) => {
      const winnerId = giraWinner(t, gira)
      if (!winnerId) return { gira, winnerId, voided: false }
      const character = gira.characters[winnerId]
      const mine = used.get(winnerId) ?? new Set<string>()
      const voided = characterRule(t) === 'winner' && !!character && mine.has(character)
      if (character) used.set(winnerId, mine.add(character))
      return { gira, winnerId, voided }
    })
}

/** Personajes con los que cada jugador ya ganó en el torneo. */
export function spentCharacters(t: Tournament, giras: Gira[]): Record<string, string[]> {
  const spent: Record<string, string[]> = {}
  for (const { gira, winnerId, voided } of giraOutcomes(t, giras)) {
    const character = winnerId && gira.characters[winnerId]
    if (winnerId && character && !voided) (spent[winnerId] ??= []).push(character)
  }
  return spent
}

type Compare = (a: Row, b: Row) => number

const byFinishes: Compare = (a, b) => {
  for (let i = 0; i < MAX_POSITION; i++) {
    if (a.finishes[i] !== b.finishes[i]) return b.finishes[i] - a.finishes[i]
  }
  return 0
}

const byPoints: Compare = (a, b) => b.points - a.points || b.giraWins - a.giraWins || byFinishes(a, b)
const byWins: Compare = (a, b) => b.giraWins - a.giraWins || b.points - a.points || byFinishes(a, b)

function rank(rows: Row[], compare: Compare): Row[] {
  const sorted = [...rows].sort(compare)
  sorted.forEach((row, i) => {
    row.rank = i > 0 && compare(sorted[i - 1], row) === 0 ? sorted[i - 1].rank : i + 1
  })
  return sorted
}

export function tournamentStandings(t: Tournament, giras: Gira[]): Row[] {
  const rows = new Map(t.playerIds.map((id) => [id, emptyRow(id)]))
  for (const { gira, winnerId, voided } of giraOutcomes(t, giras)) {
    const scores = giraScores(t, gira)
    for (const row of rows.values()) {
      row.racePoints += scores[row.playerId]
      row.points += scores[row.playerId]
      for (const result of giraResults(t, gira)) {
        const position = result[row.playerId] ?? 0
        if (position > 0) row.finishes[position - 1]++
      }
    }
    const winner = winnerId ? rows.get(winnerId) : undefined
    if (winner && !voided) {
      winner.giraWins++
      winner.bonus += t.giraBonus
      winner.points += t.giraBonus
    }
  }
  return rank([...rows.values()], t.criterion === 'wins' ? byWins : byPoints)
}

export const girasOf = (t: Tournament, giras: Gira[]) => giras.filter((g) => g.tournamentId === t.id)

/** En torneos por victorias: el primero en llegar a la meta. */
function firstToTarget(t: Tournament, giras: Gira[]): string | null {
  const wins = new Map<string, number>()
  for (const { winnerId, voided } of giraOutcomes(t, giras)) {
    if (!winnerId || voided) continue
    const total = (wins.get(winnerId) ?? 0) + 1
    if (total >= t.targetWins!) return winnerId
    wins.set(winnerId, total)
  }
  return null
}

/** Lo máximo que un piloto puede sumar en una gira; Infinity si no hay límite de carreras. */
function maxPerGira(t: Tournament): number {
  const races = t.entryMode === 'final' ? 1 : (t.racesPerGira ?? Infinity)
  return Math.max(0, ...tableOf(t)) * races + t.giraBonus
}

/**
 * Muerte súbita: el líder que ningún otro piloto puede ya alcanzar, ni empatando,
 * aunque gane todo lo que queda. null si todavía no hay ninguno.
 */
export function suddenDeathWinner(t: Tournament, giras: Gira[]): string | null {
  const played = girasOf(t, giras).length
  const remaining = t.giraCount - played
  if (!t.suddenDeath || t.targetWins || !played || remaining <= 0) return null
  const [leader, ...rivals] = tournamentStandings(t, giras)
  const value = (r: Row) => (t.criterion === 'wins' ? r.giraWins : r.points)
  const reachable = remaining * (t.criterion === 'wins' ? 1 : maxPerGira(t))
  return rivals.every((r) => value(leader) > value(r) + reachable) ? leader.playerId : null
}

export const isFinished = (t: Tournament, giras: Gira[]) =>
  t.targetWins
    ? firstToTarget(t, giras) !== null
    : girasOf(t, giras).length >= t.giraCount || suddenDeathWinner(t, giras) !== null

/** Texto corto del avance, p. ej. "gira 2 de 3" o "5 giras · meta 8 victorias". */
export function progress(t: Tournament, giras: Gira[]): string {
  const played = girasOf(t, giras).length
  return t.targetWins
    ? `${played} ${played === 1 ? 'gira' : 'giras'} · meta ${t.targetWins} victorias`
    : `${played}/${t.giraCount} giras`
}

export function tournamentChampions(t: Tournament, giras: Gira[]): string[] {
  if (!isFinished(t, giras)) return []
  if (t.targetWins) return [firstToTarget(t, giras)!]
  return tournamentStandings(t, giras).filter((r) => r.rank === 1).map((r) => r.playerId)
}

export function seasonStandings(league: League, season: Season): Row[] {
  const rows = new Map<string, Row>()
  for (const t of league.tournaments.filter((x) => x.seasonId === season.id)) {
    const champions = tournamentChampions(t, league.giras)
    for (const r of tournamentStandings(t, league.giras)) {
      if (!girasOf(t, league.giras).length) continue
      const row = rows.get(r.playerId) ?? emptyRow(r.playerId)
      row.racePoints += r.racePoints
      row.bonus += r.bonus
      row.points += r.points
      row.giraWins += r.giraWins
      r.finishes.forEach((n, i) => (row.finishes[i] += n))
      if (champions.includes(r.playerId)) {
        row.tournamentWins++
        row.bonus += t.tournamentBonus
        row.points += t.tournamentBonus
      }
      rows.set(r.playerId, row)
    }
  }
  return rank([...rows.values()], byPoints)
}
