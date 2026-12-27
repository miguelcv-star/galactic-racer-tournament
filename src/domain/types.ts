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

/**
 * winner: ganar otra vez con el mismo personaje no cuenta.
 * once: cada piloto usa cada personaje en una sola gira.
 * fixed: cada piloto corre siempre con el mismo (uno por tipo de vehículo).
 * exclusive: en una gira no puede haber dos pilotos con el mismo.
 */
export type CharacterRule = 'winner' | 'free' | 'once' | 'fixed' | 'exclusive'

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
  /** El torneo por giras se cierra cuando ya nadie puede alcanzar al líder. */
  suddenDeath?: boolean
  /** Con targetWins: además hay que sacarle esta ventaja de victorias al segundo. */
  winMargin?: number
  /** Gana quien encadene este número de giras. */
  streak?: number
  /** Sets al mejor de `giras`; el torneo, al mejor de `count` sets. */
  sets?: { giras: number; count: number }
  /** Doble corona: la meta hay que alcanzarla en pod y en speeder. */
  crown?: { by: Criterion; target: number }
  /** Solo gana la gira quien llegue 1.º en la última carrera; si no, nadie suma. */
  allOrNothing?: boolean
  entryMode: EntryMode
  criterion: Criterion
  characterRule?: CharacterRule
  /** Torneos anteriores a characterRule: false equivale a 'free'. */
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
