import type { Character, CharacterRule, Gira, League, Positions, Season, Tournament, Vehicle } from './types'

export const DEFAULT_RACE_POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0]
export const MAX_POSITION = 12
export const RACES_PER_GIRA = 6

export type Mode = 'giras' | 'target' | 'margin' | 'crown' | 'streak' | 'sets'

export const modeOf = (t: Tournament): Mode =>
  t.crown ? 'crown' : t.sets ? 'sets' : t.streak ? 'streak' : t.targetWins ? (t.winMargin ? 'margin' : 'target') : 'giras'

/** Victorias necesarias para ganar un "al mejor de n". */
export const majority = (n: number) => Math.floor(n / 2) + 1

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

/** Gana quien quede mejor en la última carrera (o en el final). null si no hay ganador. */
export function giraWinner(t: Tournament, g: Gira): string | null {
  const last = giraResults(t, g).at(-1) ?? {}
  const [best] = t.playerIds.filter((id) => (last[id] ?? 0) > 0).sort((a, b) => last[a] - last[b])
  if (!best || (t.allOrNothing && last[best] !== 1)) return null
  return best
}

export function giraScores(t: Tournament, g: Gira): Record<string, number> {
  const scores: Record<string, number> = {}
  const winner = t.allOrNothing ? giraWinner(t, g) : null
  for (const id of t.playerIds) {
    scores[id] = t.allOrNothing && id !== winner
      ? 0
      : giraResults(t, g).reduce((sum, r) => sum + pointsFor(tableOf(t), r[id] ?? 0), 0)
  }
  return scores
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
  const compare = t.criterion === 'wins' ? byWins : byPoints
  const mode = modeOf(t)
  if (mode !== 'sets' && mode !== 'streak' && mode !== 'crown') return rank([...rows.values()], compare)
  // En estos modos el campeón puede no ser quien más giras o puntos suma: va primero.
  const { champions, sets } = goal(t, giras)
  const first = (r: Row) => (champions.includes(r.playerId) ? 1 : 0)
  return rank([...rows.values()], (a, b) =>
    first(b) - first(a) || (sets[b.playerId] ?? 0) - (sets[a.playerId] ?? 0) || compare(a, b))
}

export const girasOf = (t: Tournament, giras: Gira[]) => giras.filter((g) => g.tournamentId === t.id)

export interface Goal {
  /** Vacío mientras nadie haya cumplido la meta. */
  champions: string[]
  wins: Record<string, number>
  /** Racha vigente. */
  streak: Record<string, number>
  sets: Record<string, number>
  /** Giras ganadas en el set en curso. */
  setWins: Record<string, number>
  /** Victorias o puntos en cada vehículo (doble corona). */
  crown: Record<string, Record<Vehicle, number>>
}

/** Avance en los modos con meta: recorre las giras hasta que alguien la cumple. */
export function goal(t: Tournament, giras: Gira[]): Goal {
  const zero = () => Object.fromEntries(t.playerIds.map((id) => [id, 0]))
  const state: Goal = {
    champions: [], wins: zero(), streak: zero(), sets: zero(), setWins: zero(),
    crown: Object.fromEntries(t.playerIds.map((id) => [id, { speeder: 0, pod: 0 }])),
  }
  const mode = modeOf(t)
  if (mode === 'giras') return state
  for (const { gira, winnerId, voided } of giraOutcomes(t, giras)) {
    const winner = winnerId && !voided ? winnerId : null
    if (winner) state.wins[winner]++
    for (const id of t.playerIds) state.streak[id] = id === winner ? state.streak[id] + 1 : 0

    if (mode === 'crown') {
      const scores = giraScores(t, gira)
      for (const id of t.playerIds) {
        state.crown[id][gira.vehicle] += t.crown!.by === 'wins'
          ? (id === winner ? 1 : 0)
          : scores[id] + (id === winner ? t.giraBonus : 0)
      }
      const reached = t.playerIds.filter((id) => Math.min(state.crown[id].pod, state.crown[id].speeder) >= t.crown!.target)
      const total = (id: string) => state.crown[id].pod + state.crown[id].speeder
      const best = Math.max(...reached.map(total))
      state.champions = reached.filter((id) => total(id) === best)
    } else if (winner) {
      if (mode === 'streak') {
        if (state.streak[winner] >= t.streak!) state.champions = [winner]
      } else if (mode === 'sets') {
        if (++state.setWins[winner] >= majority(t.sets!.giras)) {
          state.sets[winner]++
          state.setWins = zero()
          if (state.sets[winner] >= majority(t.sets!.count)) state.champions = [winner]
        }
      } else {
        const second = Math.max(0, ...t.playerIds.filter((id) => id !== winner).map((id) => state.wins[id]))
        if (state.wins[winner] >= t.targetWins! && state.wins[winner] - second >= (t.winMargin ?? 1)) {
          state.champions = [winner]
        }
      }
    }
    if (state.champions.length) break
  }
  return state
}

/** Lo máximo que un piloto puede sumar en una gira. */
function maxPerGira(t: Tournament): number {
  const races = t.entryMode === 'final' ? 1 : RACES_PER_GIRA
  return Math.max(0, ...tableOf(t)) * races + t.giraBonus
}

/**
 * Muerte súbita: el líder que ningún otro piloto puede ya alcanzar, ni empatando,
 * aunque gane todo lo que queda. null si todavía no hay ninguno.
 */
export function suddenDeathWinner(t: Tournament, giras: Gira[]): string | null {
  const played = girasOf(t, giras).length
  const remaining = t.giraCount - played
  if (!t.suddenDeath || modeOf(t) !== 'giras' || !played || remaining <= 0) return null
  const [leader, ...rivals] = tournamentStandings(t, giras)
  const value = (r: Row) => (t.criterion === 'wins' ? r.giraWins : r.points)
  const reachable = remaining * (t.criterion === 'wins' ? 1 : maxPerGira(t))
  return rivals.every((r) => value(leader) > value(r) + reachable) ? leader.playerId : null
}

export const isFinished = (t: Tournament, giras: Gira[]) =>
  modeOf(t) === 'giras'
    ? girasOf(t, giras).length >= t.giraCount || suddenDeathWinner(t, giras) !== null
    : goal(t, giras).champions.length > 0

/** Texto corto de la meta, p. ej. "meta 8 victorias". */
export function goalText(t: Tournament): string {
  switch (modeOf(t)) {
    case 'target': return `meta ${t.targetWins} victorias`
    case 'margin': return `meta ${t.targetWins} victorias con ventaja de ${t.winMargin}`
    case 'streak': return `racha de ${t.streak}`
    case 'sets': return `al mejor de ${t.sets!.count} sets`
    case 'crown': return `doble corona a ${t.crown!.target} ${t.crown!.by === 'wins' ? 'victorias' : 'puntos'}`
    default: return `${t.giraCount} giras`
  }
}

/** Texto corto del avance, p. ej. "2/3 giras" o "5 giras · meta 8 victorias". */
export function progress(t: Tournament, giras: Gira[]): string {
  const played = girasOf(t, giras).length
  return modeOf(t) === 'giras'
    ? `${played}/${t.giraCount} giras`
    : `${played} ${played === 1 ? 'gira' : 'giras'} · ${goalText(t)}`
}

export function tournamentChampions(t: Tournament, giras: Gira[]): string[] {
  if (!isFinished(t, giras)) return []
  if (modeOf(t) !== 'giras') return goal(t, giras).champions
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
