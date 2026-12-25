import { useState, type FormEvent } from 'react'
import { Standings } from '../components/Standings'
import { useLeague } from '../data/context'
import { store } from '../data/store'
import { seasonStandings } from '../domain/scoring'
import type { Season } from '../domain/types'

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const inThreeMonths = (start: string) => {
  const d = new Date(`${start}T12:00:00`)
  d.setMonth(d.getMonth() + 3)
  return iso(d)
}

export default function Seasons() {
  const { league, session, run, nameOf, activeSeason } = useLeague()
  const [name, setName] = useState(`Temporada ${league.seasons.length + 1}`)
  const [start, setStart] = useState(iso(new Date()))
  const [end, setEnd] = useState(inThreeMonths(iso(new Date())))

  const create = (e: FormEvent) => {
    e.preventDefault()
    const season: Season = { id: crypto.randomUUID(), name: name.trim(), start, end, status: 'active', championIds: [] }
    run(() => store.save('seasons', season))
  }

  const close = (s: Season) => {
    if (!confirm(`¿Cerrar "${s.name}"? Se corona al campeón y la siguiente empieza en cero.`)) return
    const championIds = seasonStandings(league, s).filter((r) => r.rank === 1).map((r) => r.playerId)
    run(() => store.save('seasons', { ...s, status: 'closed', championIds } as Season))
  }

  const reopen = (s: Season) => run(() => store.save('seasons', { ...s, status: 'active', championIds: [] } as Season))

  const list = [...league.seasons].sort((a, b) => b.start.localeCompare(a.start))

  return (
    <>
      <h1>Temporadas</h1>
      {session.canEdit && !activeSeason && (
        <form className="panel" onSubmit={create}>
          <h2>Nueva temporada</h2>
          <label>Nombre<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
          <div className="grid2">
            <label>Inicio<input type="date" value={start} required onChange={(e) => { setStart(e.target.value); if (e.target.value) setEnd(inThreeMonths(e.target.value)) }} /></label>
            <label>Fin<input type="date" value={end} min={start} required onChange={(e) => setEnd(e.target.value)} /></label>
          </div>
          <button>Abrir temporada</button>
        </form>
      )}
      {list.map((s) => (
        <section className="panel" key={s.id}>
          <h2>{s.name} <small>{s.status === 'active' ? 'En curso' : 'Cerrada'}</small></h2>
          <p className="muted">{s.start} → {s.end}</p>
          {s.status === 'closed' && <p className="champion">🏆 {s.championIds.length ? s.championIds.map(nameOf).join(' y ') : 'Sin campeón'}</p>}
          <Standings rows={seasonStandings(league, s)} showTournaments />
          {session.canEdit && s.status === 'active' && <button onClick={() => close(s)}>Cerrar temporada</button>}
          {session.canEdit && s.status === 'closed' && !activeSeason && <button className="ghost" onClick={() => reopen(s)}>Reabrir</button>}
        </section>
      ))}
    </>
  )
}
