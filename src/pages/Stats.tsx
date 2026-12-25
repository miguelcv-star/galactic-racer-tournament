import { useState } from 'react'
import { Emblem } from '../components/art'
import { Bars, Lines, seriesColor } from '../components/charts'
import { useLeague } from '../data/context'
import { headToHead, playerStats, pointsTimeline } from '../domain/stats'

export default function Stats() {
  const { league, activeSeason, nameOf, characterName } = useLeague()
  const [season, setSeason] = useState<string>(activeSeason?.id ?? '')
  const [pilot, setPilot] = useState('')
  const [rival, setRival] = useState('')
  const seasonId = season || null
  const all = league.players.map((p) => ({ ...p, stats: playerStats(league, p.id, seasonId) })).filter((p) => p.stats.races > 0)
  const selected = all.find((p) => p.id === pilot) ?? all[0]
  const other = all.find((p) => p.id === rival && p.id !== selected?.id) ?? all.find((p) => p.id !== selected?.id)
  const timeline = pointsTimeline(league, seasonId)
  const final = timeline.at(-1)?.totals ?? {}
  // El color sigue al piloto (su orden en la liga), no a su puesto.
  const series = league.players
    .map((p, i) => ({ id: p.id, name: p.name, color: seriesColor(i), values: timeline.map((s) => s.totals[p.id] ?? 0) }))
    .filter((s) => s.id in final)
    .sort((a, b) => final[b.id] - final[a.id])
    .slice(0, 8)
  const duel = selected && other ? headToHead(league, selected.id, other.id, seasonId) : null

  return (
    <>
      <h1>Estadísticas</h1>
      <label className="filter">Periodo
        <select value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="">Histórico completo</option>
          {league.seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      {!selected ? <p className="panel muted">Aún no hay carreras en este periodo.</p> : (
        <>
          <section className="panel">
            <h2>Evolución de puntos</h2>
            <Lines labels={timeline.map((s) => s.label)} series={series} />
          </section>
          <section className="panel">
            <h2>Victorias de carrera</h2>
            <Bars data={[...all].sort((a, b) => b.stats.wins - a.stats.wins).map((p) => ({ label: p.name, value: p.stats.wins }))} unit=" victorias" />
          </section>
          <section className="panel">
            <h2>Ficha de piloto</h2>
            <select aria-label="Piloto" value={selected.id} onChange={(e) => setPilot(e.target.value)}>
              {all.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <dl className="tiles">
              {([
                ['Carreras', selected.stats.races], ['Victorias', selected.stats.wins], ['Podios', selected.stats.podiums],
                ['Posición media', selected.stats.averagePosition?.toFixed(1) ?? '—'], ['Abandonos', selected.stats.dnf],
                ['Giras ganadas', selected.stats.giraWins], ['Torneos ganados', selected.stats.tournamentWins],
              ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <h3>Personajes usados</h3>
            <ul className="spent">
              {selected.stats.characters.map((c) => (
                <li key={c.id}><Emblem id={c.id} name={characterName(c.id)} size={32} />{characterName(c.id)}<span className="muted">{c.used} giras · {c.wins} ganadas</span></li>
              ))}
            </ul>
          </section>
          {duel && other && (
            <section className="panel">
              <h2>Cara a cara</h2>
              <div className="row">
                <span>{selected.name} contra</span>
                <select aria-label="Rival" value={other.id} onChange={(e) => setRival(e.target.value)}>
                  {all.filter((p) => p.id !== selected.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <p className="muted">Veces que cada uno quedó delante del otro.</p>
              <Bars data={[{ label: nameOf(selected.id), value: duel.aAhead }, { label: other.name, value: duel.bAhead }]} />
            </section>
          )}
        </>
      )}
    </>
  )
}
