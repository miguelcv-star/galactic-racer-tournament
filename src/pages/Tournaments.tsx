import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PodracingBanner } from '../components/art'
import { useLeague } from '../data/context'
import { CHARACTER_RULES, rulesSummary } from '../domain/rules'
import { store } from '../data/store'
import { DEFAULT_RACE_POINTS, isFinished, progress, scaledPoints, suddenDeathWinner, tournamentChampions } from '../domain/scoring'
import type { CharacterRule, Criterion, EntryMode, Vehicle } from '../domain/types'

const parseTable = (text: string) => text.split(/[\s,;]+/).filter(Boolean).map(Number)

export default function Tournaments() {
  const { league, session, run, nameOf, activeSeason } = useLeague()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [playerIds, setPlayers] = useState<string[]>([])
  const [giraCount, setGiraCount] = useState(3)
  const [byTarget, setByTarget] = useState(false)
  const [targetWins, setTargetWins] = useState(8)
  const [suddenDeath, setSuddenDeath] = useState(false)
  const [vehicle, setVehicle] = useState<Vehicle | ''>('')
  const [entryMode, setEntryMode] = useState<EntryMode>('races')
  const [criterion, setCriterion] = useState<Criterion>('points')
  const [characterRule, setCharacterRule] = useState<CharacterRule>('winner')
  const [raceTable, setRaceTable] = useState(DEFAULT_RACE_POINTS.join(', '))
  const [racesPerGira, setRacesPerGira] = useState(4)
  const [giraTable, setGiraTable] = useState('')
  const [giraBonus, setGiraBonus] = useState(10)
  const [tournamentBonus, setTournamentBonus] = useState(25)

  const racePoints = parseTable(raceTable)
  const suggestedGiraTable = scaledPoints(racePoints, racesPerGira).join(', ')
  const giraPoints = parseTable(giraTable || suggestedGiraTable)
  // La muerte súbita por puntos necesita saber cuántas carreras quedan como máximo.
  const needsRaces = !byTarget && suddenDeath && criterion === 'points' && entryMode === 'races'
  const valid = (!needsRaces || racesPerGira >= 1) && name.trim() && playerIds.length >= 2 && (byTarget ? targetWins >= 1 : giraCount >= 1)
    && racePoints.length > 0 && [...racePoints, ...giraPoints].every(Number.isFinite)

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid || !activeSeason) return
    const id = crypto.randomUUID()
    const ok = await run(() => store.save('tournaments', {
      id, seasonId: activeSeason.id, name: name.trim(), playerIds, entryMode,
      giraCount: byTarget ? 0 : giraCount, criterion: byTarget ? 'wins' : criterion,
      ...(byTarget && { targetWins }), ...(vehicle && { vehicle }),
      ...(!byTarget && suddenDeath && { suddenDeath }), ...(needsRaces && { racesPerGira }),
      characterRule, racePoints, giraPoints, giraBonus, tournamentBonus, createdAt: Date.now(),
    } as { id: string }))
    if (ok) navigate(`/torneos/${id}`)
  }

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
                <small className="muted">{rulesSummary(t).slice(0, 4)
                  .map((r) => (r.label === 'Personajes' ? r.value.split('.')[0] : r.value)).join(' · ')}</small>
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
            <label>El torneo termina
              <select value={byTarget ? 'wins' : 'giras'} onChange={(e) => setByTarget(e.target.value === 'wins')}>
                <option value="giras">Tras un número de giras</option>
                <option value="wins">Al llegar a N victorias</option>
              </select>
            </label>
            {byTarget
              ? <label>Victorias para ganar<input type="number" onWheel={(e) => e.currentTarget.blur()} min="1" value={targetWins} onChange={(e) => setTargetWins(+e.target.value)} /></label>
              : <label>Número de giras<input type="number" onWheel={(e) => e.currentTarget.blur()} min="1" value={giraCount} onChange={(e) => setGiraCount(+e.target.value)} /></label>}
            <label>Tipo de giras
              <select value={vehicle} onChange={(e) => setVehicle(e.target.value as Vehicle | '')}>
                <option value="">Cualquiera</option>
                <option value="pod">Solo podracing</option>
                <option value="speeder">Solo speeders</option>
              </select>
            </label>
            <label>Registro
              <select value={entryMode} onChange={(e) => setEntryMode(e.target.value as EntryMode)}>
                <option value="races">Carrera por carrera</option>
                <option value="final">Solo el final de la gira</option>
              </select>
            </label>
            {!byTarget && (
              <label>Gana el torneo
                <select value={criterion} onChange={(e) => setCriterion(e.target.value as Criterion)}>
                  <option value="points">Quien sume más puntos</option>
                  <option value="wins">Quien gane más giras</option>
                </select>
              </label>
            )}
            <label>Bono por gira ganada<input type="number" onWheel={(e) => e.currentTarget.blur()} min="0" value={giraBonus} onChange={(e) => setGiraBonus(+e.target.value)} /></label>
            <label>Bono por torneo ganado<input type="number" onWheel={(e) => e.currentTarget.blur()} min="0" value={tournamentBonus} onChange={(e) => setTournamentBonus(+e.target.value)} /></label>
          </div>
          {!byTarget && (
            <>
              <label className="check">
                <input type="checkbox" checked={suddenDeath} onChange={(e) => setSuddenDeath(e.target.checked)} />
                Muerte súbita
              </label>
              <p className="muted">El torneo se cierra antes de tiempo si ya nadie puede alcanzar ni empatar al líder.</p>
              {needsRaces && <label>Máximo de carreras por gira<input type="number" onWheel={(e) => e.currentTarget.blur()} min="1" value={racesPerGira} onChange={(e) => setRacesPerGira(+e.target.value)} /></label>}
            </>
          )}
          <label>Puntos por posición en carrera (1.º, 2.º, …)<input value={raceTable} onChange={(e) => setRaceTable(e.target.value)} /></label>
          {entryMode === 'final' && (
            <>
              <label>Carreras que tiene cada gira<input type="number" onWheel={(e) => e.currentTarget.blur()} min="1" value={racesPerGira} onChange={(e) => setRacesPerGira(+e.target.value)} /></label>
              <label>Puntos por posición final de la gira<input value={giraTable || suggestedGiraTable} onChange={(e) => setGiraTable(e.target.value)} /></label>
            </>
          )}
          <button disabled={!valid}>Crear torneo · {byTarget ? `meta ${targetWins} victorias` : `${giraCount} giras`}</button>
        </form>
      )}
    </>
  )
}
