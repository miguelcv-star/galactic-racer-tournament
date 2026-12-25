export interface Player { id: string; name: string }

export type Vehicle = 'speeder' | 'pod'
export interface Character { id: string; name: string; vehicle: Vehicle; style?: string }

export interface Season {
  id: string
  name: string
  start: string
  end: string
  status: 'active' | 'closed'
  championIds: string[]
}

export type EntryMode = 'races' | 'final'
export type Criterion = 'points' | 'wins'

export interface Tournament {
  id: string
  seasonId: string
  name: string
  playerIds: string[]
  giraCount: number
  /** Si está, el torneo no tiene giras fijas: termina cuando alguien suma estas victorias válidas. */
  targetWins?: number
  /** Si está, todas las giras del torneo son de este tipo. */
  vehicle?: Vehicle
  entryMode: EntryMode
  criterion: Criterion
  /** Ganar otra vez con el mismo personaje no cuenta. Si falta, se aplica. */
  uniqueWinner?: boolean
  racePoints: number[]
  /** Solo para el modo "final". */
  giraPoints: number[]
  giraBonus: number
  tournamentBonus: number
  createdAt: number
}

/** Posición de cada jugador; 0 significa abandono (DNF). */
export type Positions = Record<string, number>

export interface Gira {
  id: string
  tournamentId: string
  order: number
  vehicle: Vehicle
  characters: Record<string, string>
  races: Positions[]
  final: Positions | null
}

export interface League {
  players: Player[]
  characters: Character[]
  seasons: Season[]
  tournaments: Tournament[]
  giras: Gira[]
}
