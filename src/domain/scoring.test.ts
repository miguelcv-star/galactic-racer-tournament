import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RACE_POINTS, giraOutcomes, giraWinner, isBlocked, isFinished, suddenDeathWinner, scaledPoints, seasonStandings,
  spentCharacters, tournamentChampions, tournamentStandings,
} from './scoring'
import { headToHead, playerStats, pointsTimeline } from './stats'
import { DEFAULT_CHARACTERS } from '../data/characters'
import type { Gira, League, Positions, Season, Tournament } from './types'

const t = (over: Partial<Tournament> = {}): Tournament => ({
  id: 't1', seasonId: 's1', name: 'Copa', playerIds: ['ana', 'beto'], giraCount: 3,
  entryMode: 'races', criterion: 'points', racePoints: DEFAULT_RACE_POINTS,
  giraPoints: scaledPoints(DEFAULT_RACE_POINTS, 4), giraBonus: 10, tournamentBonus: 25,
  createdAt: 1, ...over,
})
const gira = (order: number, races: Positions[], characters: Record<string, string> = {}, over: Partial<Gira> = {}): Gira => ({
  id: `g${order}`, tournamentId: 't1', order, vehicle: 'pod', characters, races, final: null, ...over,
})
const season = (id: string): Season => ({ id, name: id, start: '2026-01-01', end: '2026-04-01', status: 'active', championIds: [] })
const league = (tournaments: Tournament[], giras: Gira[]): League => ({
  players: [], characters: [], seasons: [season('s1'), season('s2')], tournaments, giras,
})
const sebulba = { ana: 'sebulba', beto: 'gasgano' }

describe('gira', () => {
  it('suma puntos por carrera y el abandono vale 0', () => {
    const rows = tournamentStandings(t({ giraBonus: 0 }), [gira(1, [{ ana: 1, beto: 0 }, { ana: 3, beto: 2 }])])
    expect(rows.map((r) => [r.playerId, r.points])).toEqual([['ana', 25], ['beto', 12]])
  })
  it('el empate lo decide la última carrera', () => {
    expect(giraWinner(t(), gira(1, [{ ana: 1, beto: 2 }, { ana: 2, beto: 1 }]))).toBe('beto')
  })
  it('no tiene ganador si nadie terminó', () => {
    expect(giraWinner(t(), gira(1, [{ ana: 0, beto: 0 }]))).toBeNull()
  })
  it('en modo final usa la tabla por gira', () => {
    const rows = tournamentStandings(t({ entryMode: 'final' }), [gira(1, [], {}, { final: { ana: 2, beto: 1 } })])
    expect(rows.map((r) => [r.playerId, r.points])).toEqual([['beto', 70], ['ana', 48]])
  })
})

describe('regla de personaje', () => {
  const giras = [
    gira(1, [{ ana: 1, beto: 2 }], sebulba),
    gira(2, [{ ana: 1, beto: 2 }], sebulba),
  ]
  it('anula la victoria repetida pero conserva los puntos de carrera', () => {
    expect(giraOutcomes(t(), giras).map((o) => o.voided)).toEqual([false, true])
    const ana = tournamentStandings(t(), giras)[0]
    expect([ana.giraWins, ana.racePoints, ana.points]).toEqual([1, 30, 40])
    expect(spentCharacters(t(), giras)).toEqual({ ana: ['sebulba'] })
  })
  it('es individual: otro jugador sí puede ganar con ese personaje', () => {
    const more = [giras[0], gira(2, [{ ana: 2, beto: 1 }], { ana: 'gasgano', beto: 'sebulba' })]
    expect(giraOutcomes(t(), more).map((o) => o.voided)).toEqual([false, false])
  })
  it('en modalidad libre se puede repetir', () => {
    expect(giraOutcomes(t({ uniqueWinner: false }), giras).map((o) => o.voided)).toEqual([false, false])
  })
  it('se libera en otro torneo', () => {
    const t2 = t({ id: 't2' })
    const again = gira(1, [{ ana: 1, beto: 2 }], sebulba, { id: 'x', tournamentId: 't2' })
    expect(giraOutcomes(t2, [...giras, again])[0].voided).toBe(false)
  })
})

describe('modalidades que bloquean la elección', () => {
  const pool = ['sebulba', 'gasgano'].map((id) => ({ id, name: id, vehicle: 'pod' as const }))
  const first = gira(1, [{ ana: 1, beto: 2 }], sebulba)
  const next = gira(2, [], { beto: 'sebulba' })
  it('una sola gira: no repite su personaje, pero sí el de otro', () => {
    const rule = t({ characterRule: 'once' })
    expect(isBlocked(rule, [first], next, 'ana', 'sebulba', pool)).toBe(true)
    expect(isBlocked(rule, [first], next, 'ana', 'gasgano', pool)).toBe(false)
  })
  it('una sola gira: tras usar todos, vuelven a estar disponibles', () => {
    const rule = t({ characterRule: 'once' })
    const played = [first, gira(2, [], { ana: 'gasgano' })]
    const third = gira(3, [])
    expect(isBlocked(rule, played, third, 'ana', 'sebulba', pool)).toBe(false)
    expect(isBlocked(rule, played, third, 'ana', 'gasgano', pool)).toBe(false)
    const more = [...played, gira(3, [], { ana: 'sebulba' })]
    expect(isBlocked(rule, more, gira(4, []), 'ana', 'sebulba', pool)).toBe(true)
    expect(isBlocked(rule, more, gira(4, []), 'ana', 'gasgano', pool)).toBe(false)
  })
  it('una sola gira: se pueden jugar 10 giras con 8 pods', () => {
    const pods = DEFAULT_CHARACTERS.filter((c) => c.vehicle === 'pod')
    expect(pods).toHaveLength(8)
    const rule = t({ characterRule: 'once', giraCount: 10, vehicle: 'pod' })
    const played: Gira[] = []
    for (let order = 1; order <= 10; order++) {
      const next = gira(order, [])
      const free = pods.find((c) => !isBlocked(rule, played, next, 'ana', c.id, pods))
      expect(free).toBeDefined()
      played.push({ ...next, characters: { ana: free!.id } })
    }
  })
  it('mismo personaje: solo el de su primera gira con ese vehículo', () => {
    const rule = t({ characterRule: 'fixed' })
    expect(isBlocked(rule, [first], next, 'ana', 'sebulba', pool)).toBe(false)
    expect(isBlocked(rule, [first], next, 'ana', 'gasgano', pool)).toBe(true)
    expect(isBlocked(rule, [first], { ...next, vehicle: 'speeder' }, 'ana', 'gasgano', pool)).toBe(false)
  })
  it('sin compartir: no el que ya eligió otro en la gira', () => {
    const rule = t({ characterRule: 'exclusive' })
    expect(isBlocked(rule, [first], next, 'ana', 'sebulba', pool)).toBe(true)
    expect(isBlocked(rule, [first], next, 'ana', 'gasgano', pool)).toBe(false)
  })
  it('editar una gira no choca consigo misma', () => {
    expect(isBlocked(t({ characterRule: 'once' }), [first], first, 'ana', 'sebulba', pool)).toBe(false)
  })
})

describe('torneo', () => {
  // ana gana 2 giras por poco; beto suma más puntos en la tercera.
  const giras = [
    gira(1, [{ ana: 1, beto: 2 }], { ana: 'a', beto: 'b' }),
    gira(2, [{ ana: 1, beto: 2 }], { ana: 'c', beto: 'b' }),
    gira(3, [{ ana: 12, beto: 1 }, { ana: 12, beto: 1 }], { ana: 'd', beto: 'b' }),
  ]
  it('criterio por puntos', () => {
    expect(tournamentChampions(t(), giras)).toEqual(['beto'])
  })
  it('criterio por giras ganadas', () => {
    expect(tournamentChampions(t({ criterion: 'wins' }), giras)).toEqual(['ana'])
  })
  it('sin campeón hasta completar las giras', () => {
    expect(tournamentChampions(t(), giras.slice(0, 2))).toEqual([])
  })
  it('empate total comparte la posición', () => {
    const rows = tournamentStandings(t(), [gira(1, [{ ana: 0, beto: 0 }])])
    expect(rows.map((r) => r.rank)).toEqual([1, 1])
  })
})

describe('torneo por victorias', () => {
  const meta = t({ targetWins: 2, giraCount: 0, criterion: 'wins' })
  const win = (order: number, character: string) => gira(order, [{ ana: 1, beto: 2 }], { ana: character, beto: 'x' })
  it('no termina por número de giras ni con personaje repetido', () => {
    const repeated = [win(1, 'sebulba'), win(2, 'sebulba'), win(3, 'sebulba')]
    expect(tournamentChampions(meta, repeated)).toEqual([])
  })
  it('gana quien llega primero a la meta', () => {
    expect(tournamentChampions(meta, [win(1, 'sebulba'), win(2, 'gasgano')])).toEqual(['ana'])
  })
})

describe('modos con meta', () => {
  /** Una gira ganada por ana ('a') o beto ('b'); '-' = sin ganador. */
  const run = (results: string, vehicle: (i: number) => Gira['vehicle'] = () => 'pod') =>
    [...results].map((r, i) => gira(i + 1, [], {}, {
      vehicle: vehicle(i),
      final: r === 'a' ? { ana: 1, beto: 2 } : r === 'b' ? { ana: 2, beto: 1 } : { ana: 0, beto: 0 },
    }))
  const mode = (over: Partial<Tournament>) => t({ entryMode: 'final', criterion: 'wins', giraCount: 0, characterRule: 'free', ...over })
  const champions = (over: Partial<Tournament>, results: string) => tournamentChampions(mode(over), run(results))

  it('ventaja de N: exige la meta y la diferencia', () => {
    const rule = { targetWins: 3, winMargin: 2 }
    expect(champions(rule, 'ababa')).toEqual([])
    expect(champions(rule, 'ababaa')).toEqual(['ana'])
  })
  it('racha: una gira perdida o desierta la corta', () => {
    expect(champions({ streak: 3 }, 'aabaa-a')).toEqual([])
    expect(champions({ streak: 3 }, 'aabbb')).toEqual(['beto'])
  })
  it('por sets: gana quien se lleve más sets aunque sume menos giras', () => {
    const rule = { sets: { giras: 3, count: 3 } }
    // ana gana un set 2-1, beto otro 2-0 y ana el decisivo 2-0.
    expect(champions(rule, 'abab')).toEqual([])
    expect(champions(rule, 'ababa' + 'bb' + 'aa')).toEqual(['ana'])
    expect(tournamentStandings(mode(rule), run('aba' + 'bb' + 'aa'))[0].playerId).toBe('ana')
  })
  it('doble corona: hay que alcanzar la meta en los dos vehículos', () => {
    const rule = mode({ crown: { by: 'wins', target: 2 } })
    const vehicle = (i: number) => (i < 3 ? 'pod' as const : 'speeder' as const)
    expect(tournamentChampions(rule, run('aaab', vehicle))).toEqual([])
    expect(tournamentChampions(rule, run('aaaaa', vehicle))).toEqual(['ana'])
  })
  it('doble corona por puntos cuenta el bono de gira', () => {
    const rule = mode({ crown: { by: 'points', target: 70 }, criterion: 'points' })
    expect(tournamentChampions(rule, run('aa', (i) => (i ? 'speeder' : 'pod')))).toEqual(['ana'])
  })
  it('todo o nada: sin llegar 1.º nadie gana ni suma', () => {
    const rule = mode({ allOrNothing: true, criterion: 'points' })
    const second = gira(1, [], {}, { final: { ana: 2, beto: 3 } })
    expect(giraWinner(rule, second)).toBeNull()
    expect(tournamentStandings(rule, [second]).map((r) => r.points)).toEqual([0, 0])
    expect(tournamentStandings(rule, run('a')).map((r) => r.points)).toEqual([70, 0])
  })
  it('carrera a carrera: la última decide la gira y todas suman', () => {
    const g = gira(1, [{ ana: 1, beto: 2 }, { ana: 1, beto: 2 }, { ana: 3, beto: 2 }])
    expect(giraWinner(t(), g)).toBe('beto')
  })
})

describe('muerte súbita', () => {
  const win = (order: number) => gira(order, [{ ana: 1, beto: 2 }])
  const wins = t({ suddenDeath: true, criterion: 'wins', giraCount: 5 })
  it('por giras: cierra solo cuando el rival ya no puede ni empatar', () => {
    expect(suddenDeathWinner(wins, [win(1), win(2)])).toBeNull()
    expect(suddenDeathWinner(wins, [win(1), win(2), win(3)])).toBe('ana')
    expect(tournamentChampions(wins, [win(1), win(2), win(3)])).toEqual(['ana'])
    expect(isFinished({ ...wins, suddenDeath: false }, [win(1), win(2), win(3)])).toBe(false)
  })
  it('por puntos: cuenta las carreras y bonos que faltan', () => {
    // Ventaja de 13 por gira ganada (15 + 10 - 12); en juego, 25 por gira restante.
    const points = t({ suddenDeath: true, giraCount: 4, entryMode: 'final', giraPoints: DEFAULT_RACE_POINTS })
    const g = (order: number) => gira(order, [], {}, { final: { ana: 1, beto: 2 } })
    expect(suddenDeathWinner(points, [g(1), g(2)])).toBeNull()
    expect(suddenDeathWinner(points, [g(1), g(2), g(3)])).toBe('ana')
    // Carrera a carrera quedan hasta 6 carreras por gira: todavía se puede remontar.
    expect(suddenDeathWinner({ ...points, entryMode: 'races' }, [win(1), win(2), win(3)])).toBeNull()
  })
  it('por puntos con solo el final de la gira', () => {
    const final = t({ suddenDeath: true, giraCount: 3, entryMode: 'final', giraPoints: [60, 10], giraBonus: 0 })
    const g = (order: number) => gira(order, [], {}, { final: { ana: 1, beto: 2 } })
    expect(suddenDeathWinner(final, [g(1)])).toBeNull()
    expect(suddenDeathWinner(final, [g(1), g(2)])).toBe('ana')
  })
})

describe('temporada y estadísticas', () => {
  const data = league([t({ giraCount: 1 })], [gira(1, [{ ana: 1, beto: 0 }], sebulba)])
  it('suma carreras, bono de gira y bono de torneo', () => {
    const ana = seasonStandings(data, data.seasons[0])[0]
    expect([ana.playerId, ana.points, ana.tournamentWins]).toEqual(['ana', 50, 1])
  })
  it('la temporada nueva empieza en cero', () => {
    expect(seasonStandings(data, data.seasons[1])).toEqual([])
  })
  it('calcula estadísticas, cara a cara y evolución', () => {
    expect(playerStats(data, 'ana', 's1')).toMatchObject({ races: 1, wins: 1, giraWins: 1, tournamentWins: 1, averagePosition: 1 })
    expect(playerStats(data, 'beto', null)).toMatchObject({ dnf: 1, averagePosition: null })
    expect(headToHead(data, 'ana', 'beto', null)).toEqual({ aAhead: 1, bAhead: 0 })
    expect(pointsTimeline(data, 's1')[0].totals).toEqual({ ana: 50, beto: 0 })
  })
})
