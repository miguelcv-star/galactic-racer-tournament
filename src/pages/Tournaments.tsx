import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PodracingBanner } from '../components/art'
import { useLeague } from '../data/context'
import { CHARACTER_RULES, shortRules } from '../domain/rules'
import { store } from '../data/store'
import { DEFAULT_RACE_POINTS, goalText, isFinished, progress, RACES_PER_GIRA, scaledPoints, suddenDeathWinner, tournamentChampions, type Mode } from '../domain/scoring'
import type { CharacterRule, Criterion, EntryMode, Tournament, Vehicle } from '../domain/types'

const parseTable = (text: string) => text.split(/[\s,;]+/).filter(Boolean).map(Number)

export default function Tournaments() {
  const { league, session, run, nameOf, activeSeason } = useLeague()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [playerIds, setPlayers] = useState<string[]>([])
  const [giraCount, setGiraCount] = useState(3)
  const [mode, setMode] = useState<Mode>('giras')
  const [winMargin, setWinMargin] = useState(2)
  const [streak, setStreak] = useState(3)
  const [setGiras, setSetGiras] = useState(5)
  const [setCount, setSetCount] = useState(3)
  const [crownBy, setCrownBy] = useState<Criterion>('wins')
  const [crownWins, setCrownWins] = useState(4)
  const [crownPoints, setCrownPoints] = useState(300)
  const [allOrNothing, setAllOrNothing] = useState(false)
  const [targetWins, setTargetWins] = useState(8)
  const [suddenDeath, setSuddenDeath] = useState(false)
  const [vehicle, setVehicle] = useState<Vehicle | ''>('')
  const [entryMode, setEntryMode] = useState<EntryMode>('races')
  const [criterion, setCriterion] = useState<Criterion>('points')
  const [characterRule, setCharacterRule] = useState<CharacterRule>('winner')
  const [raceTable, setRaceTable] = useState(DEFAULT_RACE_POINTS.join(', '))
  const [giraTable, setGiraTable] = useState('')
  const [giraBonus, setGiraBonus] = useState(10)
  const [tournamentBonus, setTournamentBonus] = useState(25)

  const racePoints = parseTable(raceTable)
  const suggestedGiraTable = scaledPoints(racePoints, RACES_PER_GIRA).join(', ')
  const giraPoints = parseTable(giraTable || suggestedGiraTable)

  // Carrera por carrera solo tiene sentido si el torneo se gana por puntos.
  const byPoints = (mode === 'giras' && criterion === 'points') || (mode === 'crown' && crownBy === 'points')
  const entry: EntryMode = byPoints ? entryMode : 'final'
  const usesTarget = mode === 'target' || mode === 'margin'
  const crownTarget = crownBy === 'wins' ? crownWins : crownPoints

  const settings: Partial<Tournament> & Pick<Tournament, 'giraCount' | 'criterion'> = {
    giraCount: mode === 'giras' ? giraCount : 0,
    criterion: byPoints ? 'points' : 'wins',
    ...(usesTarget && { targetWins }),
    ...(mode === 'margin' && { winMargin }),
    ...(mode === 'streak' && { streak }),
    ...(mode === 'sets' && { sets: { giras: setGiras, count: setCount } }),
    ...(mode === 'crown' && { crown: { by: crownBy, target: crownTarget } }),
    ...(mode === 'giras' && suddenDeath && { suddenDeath }),
    ...(mode !== 'crown' && vehicle && { vehicle }),
    ...(allOrNothing && { allOrNothing }),
  }
  const whole = (n: number, min: number) => Number.isInteger(n) && n >= min
  const goalOk = {
    giras: whole(giraCount, 1),
    target: whole(targetWins, 1),
    margin: whole(targetWins, 1) && whole(winMargin, 2),
    streak: whole(streak, 2),
    sets: true,
    crown: whole(crownTarget, 1),
  }[mode]
  const valid = name.trim() && playerIds.length >= 2 && goalOk
    && racePoints.length > 0 && [...racePoints, ...giraPoints].every(Number.isFinite)

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid || !activeSeason) return
    const id = crypto.randomUUID()
    const ok = await run(() => store.save('tournaments', {
      id, seasonId: activeSeason.id, name: name.trim(), playerIds, entryMode: entry, ...settings,
      characterRule, racePoints, giraPoints, giraBonus, tournamentBonus, createdAt: Date.now(),
    } as { id: string }))
    if (ok) navigate(`/torneos/${id}`)
  }

  const number = (label: string, value: number, set: (n: number) => void, min = 1) => (
    <label>{label}<input type="number" onWheel={(e) => e.currentTarget.blur()} min={min} value={value} onChange={(e) => set(+e.target.value)} /></label>
  )

  const list = [...league.tournaments].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <>
      <h1>Torneos</h1>
      <PodracingBanner />
      <section className="panel">
        <ul className="cards">
          {list.map((t) => (
            <li key={t.id}>
              <Link to={`/torneos/${t.id}`}>
                <strong>{t.name}</strong>
                <span>{league.seasons.find((s) => s.id === t.seasonId)?.name}</span>
                <span>{isFinished(t, league.giras)
                  ? `🏆 ${tournamentChampions(t, league.giras).map(nameOf).join(' y ')}${suddenDeathWinner(t, league.giras) ? ' ⚡ muerte súbita' : ''}`
                  : `En curso: ${progress(t, league.giras)}`}</span>
                <small className="muted">{shortRules(t)}</small>
              </Link>
            </li>
          ))}
        </ul>
        {!list.length && <p className="muted">Todavía no hay torneos.</p>}
      </section>

      {session.canEdit && !activeSeason && <p className="panel">Para crear un torneo primero <Link to="/temporadas">abre una temporada</Link>.</p>}
      {session.canEdit && activeSeason && (
        <form className="panel" onSubmit={create}>
          <h2>Nuevo torneo</h2>
          <label>Nombre<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Copa Boonta" required /></label>
          <fieldset>
            <legend>Pilotos (mínimo 2)</legend>
            {league.players.map((p) => (
              <label key={p.id} className="check">
                <input type="checkbox" checked={playerIds.includes(p.id)}
                  onChange={(e) => setPlayers(e.target.checked ? [...playerIds, p.id] : playerIds.filter((x) => x !== p.id))} />
                {p.name}
              </label>
            ))}
            {league.players.length < 2 && <p className="muted">Agrega pilotos en <Link to="/ajustes">Ajustes</Link>.</p>}
          </fieldset>
          <label>Modalidad de personajes
            <select value={characterRule} onChange={(e) => setCharacterRule(e.target.value as CharacterRule)}>
              {Object.entries(CHARACTER_RULES).map(([value, rule]) => <option key={value} value={value}>{rule.label}</option>)}
            </select>
            <small>{CHARACTER_RULES[characterRule].help}</small>
          </label>
          <div className="grid2">
            <label>Modo de torneo
              <select value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
                <option value="giras">Número de giras</option>
                <option value="target">Meta de victorias</option>
                <option value="margin">Ventaja de N</option>
                <option value="crown">Doble corona</option>
                <option value="streak">Racha</option>
                <option value="sets">Por sets</option>
              </select>
            </label>
            {mode === 'giras' && (
              <>
                {number('Número de giras', giraCount, setGiraCount)}
                <label>Gana el torneo
                  <select value={criterion} onChange={(e) => setCriterion(e.target.value as Criterion)}>
                    <option value="points">Quien sume más puntos</option>
                    <option value="wins">Quien gane más giras</option>
                  </select>
                </label>
              </>
            )}
            {usesTarget && number('Victorias para ganar', targetWins, setTargetWins)}
            {mode === 'margin' && number('Ventaja mínima sobre el segundo', winMargin, setWinMargin, 2)}
            {mode === 'streak' && number('Giras seguidas para ganar', streak, setStreak, 2)}
            {mode === 'sets' && (
              <>
                <label>Cada set
                  <select value={setGiras} onChange={(e) => setSetGiras(+e.target.value)}>
                    {[3, 5, 9].map((n) => <option key={n} value={n}>Al mejor de {n} giras (gana con {Math.floor(n / 2) + 1})</option>)}
                  </select>
                </label>
                <label>El torneo
                  <select value={setCount} onChange={(e) => setSetCount(+e.target.value)}>
                    {[1, 3, 5, 7].map((n) => <option key={n} value={n}>Al mejor de {n} {n === 1 ? 'set' : 'sets'}</option>)}
                  </select>
                </label>
              </>
            )}
            {mode === 'crown' && (
              <>
                <label>La corona se gana
                  <select value={crownBy} onChange={(e) => setCrownBy(e.target.value as Criterion)}>
                    <option value="wins">Por giras ganadas</option>
                    <option value="points">Por puntos</option>
                  </select>
                </label>
                {crownBy === 'wins'
                  ? number('Victorias en cada vehículo', crownWins, setCrownWins)
                  : number('Puntos en cada vehículo', crownPoints, setCrownPoints)}
              </>
            )}
            {mode !== 'crown' && (
              <label>Tipo de giras
                <select value={vehicle} onChange={(e) => setVehicle(e.target.value as Vehicle | '')}>
                  <option value="">Cualquiera</option>
                  <option value="pod">Solo podracing</option>
                  <option value="speeder">Solo speeders</option>
                </select>
              </label>
            )}
            {byPoints && (
              <label>Registro
                <select value={entryMode} onChange={(e) => setEntryMode(e.target.value as EntryMode)}>
                  <option value="races">Carrera por carrera ({RACES_PER_GIRA})</option>
                  <option value="final">Solo el final de la gira</option>
                </select>
              </label>
            )}
            {number('Bono por gira ganada', giraBonus, setGiraBonus, 0)}
            {number('Bono por torneo ganado', tournamentBonus, setTournamentBonus, 0)}
          </div>
          <label className="check">
            <input type="checkbox" checked={allOrNothing} onChange={(e) => setAllOrNothing(e.target.checked)} />
            Todo o nada
          </label>
          <p className="muted">Solo gana la gira quien llegue 1.º en la última carrera. Si ninguno lo logra, nadie suma puntos.</p>
          {mode === 'giras' && (
            <>
              <label className="check">
                <input type="checkbox" checked={suddenDeath} onChange={(e) => setSuddenDeath(e.target.checked)} />
                Muerte súbita
              </label>
              <p className="muted">El torneo se cierra antes de tiempo si ya nadie puede alcanzar ni empatar al líder.</p>
            </>
          )}
          {entry === 'races'
            ? <label>Puntos por posición en carrera (1.º, 2.º, …)<input value={raceTable} onChange={(e) => setRaceTable(e.target.value)} /></label>
            : <label>Puntos por posición final de la gira (1.º, 2.º, …)<input value={giraTable || suggestedGiraTable} onChange={(e) => setGiraTable(e.target.value)} /></label>}
          <button disabled={!valid}>Crear torneo · {goalText(settings as Tournament)}</button>
        </form>
      )}
    </>
  )
}
