import { useLeague } from '../data/context'
import type { Row } from '../domain/scoring'
import { Emblem } from './art'

export function Standings({ rows, showTournaments = false }: { rows: Row[]; showTournaments?: boolean }) {
  const { nameOf } = useLeague()
  if (!rows.length) return <p className="muted">Aún no hay resultados.</p>
  return (
    <div className="scroll">
      <table className="standings">
        <thead>
          <tr>
            <th>#</th><th>Piloto</th><th>Puntos</th><th title="Puntos de carreras">Carrera</th>
            <th>Bonos</th><th title="Giras ganadas">Giras</th>{showTournaments && <th title="Torneos ganados">Torneos</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.playerId} className={r.rank === 1 ? 'leader' : ''}>
              <td>{r.rank}</td>
              <td className="pilot"><Emblem id={r.playerId} name={nameOf(r.playerId)} size={28} />{nameOf(r.playerId)}</td>
              <td><strong>{r.points}</strong></td><td>{r.racePoints}</td><td>{r.bonus}</td><td>{r.giraWins}</td>
              {showTournaments && <td>{r.tournamentWins}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
