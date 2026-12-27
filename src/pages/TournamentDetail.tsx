import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Emblem } from '../components/art'
import { Standings } from '../components/Standings'
import { useLeague } from '../data/context'
import { rulesSummary } from '../domain/rules'
import { store } from '../data/store'
import { characterRule, giraOutcomes, girasOf, giraResults, isFinished, progress, spentCharacters, suddenDeathWinner, tournamentChampions, tournamentStandings, usedThisRound } from '../domain/scoring'
import type { Gira } from '../domain/types'
import GiraForm from './GiraForm'

export default function TournamentDetail() {
  const { id } = useParams()
  const { league, session, run, nameOf, characterName } = useLeague()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<Gira | 'new' | null>(null)
  const [maxRaces, setMaxRaces] = useState(4)
  const tournament = league.tournaments.find((t) => t.id === id)
  if (!tournament) return <p className="panel">Ese torneo no existe. <Link to="/torneos">Volver</Link></p>

  const season = league.seasons.find((s) => s.id === tournament.seasonId)
  const canEdit = session.canEdit && season?.status === 'active'
  const outcomes = giraOutcomes(tournament, league.giras)
  const rule = characterRule(tournament)
  const spent = spentCharacters(tournament, league.giras)
  // Qué personajes se listan por piloto: los ganadores gastados, o todos los ya usados.
  const listed = (p: string) => {
    if (rule === 'winner') return spent[p] ?? []
    if (rule === 'fixed') return [...new Set(outcomes.map((o) => o.gira.characters[p]).filter(Boolean))]
    if (rule !== 'once') return []
    const giras = girasOf(tournament, league.giras)
    return (['speeder', 'pod'] as const).flatMap((v) => [...usedThisRound(giras, league.characters, v, p)])
  }
  const showsCharacters = rule === 'winner' || rule === 'once' || rule === 'fixed'
  const panel = {
    winner: { title: 'Personajes gastados', help: 'Ganar de nuevo con uno de estos no cuenta como victoria.' },
    once: { title: 'Personajes usados', help: 'No se pueden repetir hasta haber usado todos los de su tipo; entonces vuelven a estar disponibles.' },
    fixed: { title: 'Personaje de cada piloto', help: 'Con estos correrá el resto del torneo.' },
    free: { title: '', help: '' },
    exclusive: { title: '', help: 'En una misma gira no se puede compartir personaje.' },
  }[rule]
  const finished = isFinished(tournament, league.giras)

  // Por puntos y carrera a carrera hace falta un máximo de carreras; no menor que las ya corridas.
  const needsRaces = tournament.criterion === 'points' && tournament.entryMode === 'races'
  const longest = Math.max(1, ...outcomes.map((o) => o.gira.races.length))

  const toggleSuddenDeath = () => {
    const { suddenDeath, racesPerGira: _, ...rest } = tournament
    const next = suddenDeath
      ? rest
      : { ...rest, suddenDeath: true, ...(needsRaces && { racesPerGira: Math.max(maxRaces, longest) }) }
    const winner = suddenDeathWinner(next, league.giras)
    const question = suddenDeath
      ? '¿Desactivar la muerte súbita?'
      : winner
        ? `¿Activar la muerte súbita? El torneo se cierra ya y ${nameOf(winner)} queda campeón.`
        : '¿Activar la muerte súbita en este torneo?'
    if (confirm(question)) run(() => store.save('tournaments', next))
  }

  const removeTournament = async () => {
    if (!confirm(`¿Borrar "${tournament.name}" y todas sus giras? No se puede deshacer.`)) return
    const ok = await run(async () => {
      for (const { gira } of outcomes) await store.remove('giras', gira.id)
      await store.remove('tournaments', tournament.id)
    })
    if (ok) navigate('/torneos')
  }

  return (
    <>
      <h1>{tournament.name}</h1>
      <p className="muted">{season?.name} · {progress(tournament, league.giras)}</p>
      <section className="panel">
        <h2>Reglas del torneo</h2>
        <dl className="rules">
          {rulesSummary(tournament).map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
        </dl>
        {canEdit && !tournament.targetWins && (tournament.suddenDeath || !finished) && (
          <div className="row actions">
            {needsRaces && !tournament.suddenDeath && (
              <label>Máximo de carreras por gira
                <input type="number" min={longest} value={Math.max(maxRaces, longest)}
                  onWheel={(e) => e.currentTarget.blur()} onChange={(e) => setMaxRaces(+e.target.value)} />
              </label>
            )}
            <button className="ghost" onClick={toggleSuddenDeath}>
              {tournament.suddenDeath ? 'Desactivar muerte súbita' : '⚡ Activar muerte súbita'}
            </button>
          </div>
        )}
      </section>
      {finished && <p className="champion">🏆 {suddenDeathWinner(tournament, league.giras) ? '⚡ Campeón por muerte súbita' : 'Campeón'}: <strong>{tournamentChampions(tournament, league.giras).map(nameOf).join(' y ')}</strong></p>}

      <section className="panel">
        <h2>Clasificación</h2>
        <Standings rows={tournamentStandings(tournament, league.giras)} />
      </section>

      {(showsCharacters || tournament.targetWins) && <section className="panel">
        <h2>{tournament.targetWins ? `Avance${showsCharacters ? ` y ${panel.title.toLowerCase()}` : ''}` : panel.title}</h2>
        {panel.help && <p className="muted">{panel.help}</p>}
        <ul className="spent">
          {tournament.playerIds.map((p) => (
            <li key={p}>
              <strong>{nameOf(p)}</strong>
              {tournament.targetWins && <span className="warn">{outcomes.filter((o) => o.winnerId === p && !o.voided).length} de {tournament.targetWins} victorias</span>}
              {listed(p).map((c) => <span key={c} className="chip"><Emblem id={c} name={characterName(c)} size={24} />{characterName(c)}</span>)}
              {showsCharacters && !listed(p).length && <span className="muted">ninguno</span>}
            </li>
          ))}
        </ul>
      </section>}

      <section className="panel">
        <h2>Giras</h2>
        {outcomes.map(({ gira, winnerId, voided }) => (
          <article key={gira.id} className="gira">
            <header>
              <strong>Gira {gira.order} · {gira.vehicle === 'pod' ? 'Podracing' : 'Speeder'}</strong>
              <span>{winnerId ? `Ganó ${nameOf(winnerId)} con ${characterName(gira.characters[winnerId])}` : 'Sin ganador'}</span>
              {voided && <span className="warn">⚠ Victoria no válida: personaje repetido</span>}
              {canEdit && <button className="ghost" onClick={() => setEditing(gira)}>Editar</button>}
              {canEdit && <button className="ghost" onClick={() => confirm(`¿Borrar la gira ${gira.order}?`) && run(() => store.remove('giras', gira.id))}>Borrar</button>}
            </header>
            <div className="scroll">
              <table>
                <thead>
                  <tr><th>Piloto</th><th>Personaje</th>{giraResults(tournament, gira).map((_, i) => <th key={i}>{tournament.entryMode === 'final' ? 'Final' : `C${i + 1}`}</th>)}</tr>
                </thead>
                <tbody>
                  {tournament.playerIds.map((p) => (
                    <tr key={p}>
                      <td>{nameOf(p)}</td><td>{characterName(gira.characters[p])}</td>
                      {giraResults(tournament, gira).map((r, i) => <td key={i}>{!(p in r) ? '—' : r[p] === 0 ? 'DNF' : `${r[p]}.º`}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
        {canEdit && !editing && !finished && <button onClick={() => setEditing('new')}>Registrar ganador y resultados · gira {outcomes.length + 1}</button>}
      </section>

      {canEdit && editing && (
        <GiraForm
          key={editing === 'new' ? 'new' : editing.id}
          tournament={tournament}
          gira={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      )}
      {canEdit && <button className="ghost danger" onClick={removeTournament}>Borrar torneo</button>}
    </>
  )
}
