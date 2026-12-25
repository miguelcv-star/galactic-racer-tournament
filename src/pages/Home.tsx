import { Link } from 'react-router-dom'
import { Gallery, Hero, Planets } from '../components/art'
import { Bars } from '../components/charts'
import { Standings } from '../components/Standings'
import { useLeague } from '../data/context'
import { girasOf, isFinished, seasonStandings } from '../domain/scoring'

export default function Home() {
  const { league, activeSeason, nameOf } = useLeague()
  const rows = activeSeason ? seasonStandings(league, activeSeason) : []
  const current = league.tournaments
    .filter((t) => t.seasonId === activeSeason?.id && !isFinished(t, league.giras))
    .sort((a, b) => b.createdAt - a.createdAt)
  const lastClosed = league.seasons.filter((s) => s.status === 'closed').sort((a, b) => b.end.localeCompare(a.end))[0]
  const daysLeft = activeSeason ? Math.ceil((Date.parse(activeSeason.end) - Date.now()) / 86_400_000) : 0

  return (
    <>
      <section className="hero">
        <Hero />
        <div className="hero-text">
          <h1>{activeSeason ? activeSeason.name : 'Liga Outer Rim'}</h1>
          <p>
            {activeSeason
              ? daysLeft > 0 ? `Quedan ${daysLeft} días · termina el ${activeSeason.end}` : 'La temporada llegó a su fecha final: ciérrala para coronar campeón.'
              : 'Crea una temporada para empezar a competir.'}
          </p>
          {!activeSeason && <Link className="button" to="/temporadas">Crear temporada</Link>}
        </div>
      </section>
      <Planets />
      {lastClosed && lastClosed.championIds.length > 0 && (
        <p className="champion">🏆 Último campeón: <strong>{lastClosed.championIds.map(nameOf).join(' y ')}</strong> ({lastClosed.name})</p>
      )}
      <section className="panel">
        <h2>Clasificación de la temporada</h2>
        <Standings rows={rows} showTournaments />
        {rows.length > 0 && <Bars data={rows.map((r) => ({ label: nameOf(r.playerId), value: r.points }))} unit=" puntos" />}
      </section>
      <section className="panel">
        <h2>Torneos en curso</h2>
        {current.length === 0 && <p className="muted">No hay torneos abiertos. <Link to="/torneos">Crear uno</Link></p>}
        <ul className="cards">
          {current.map((t) => (
            <li key={t.id}><Link to={`/torneos/${t.id}`}><strong>{t.name}</strong><span>Gira {girasOf(t, league.giras).length} de {t.giraCount}</span></Link></li>
          ))}
        </ul>
      </section>
      <Gallery />
    </>
  )
}
