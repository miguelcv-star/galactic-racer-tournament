import { useState, type FormEvent } from 'react'
import { useLeague } from '../data/context'
import { store } from '../data/store'
import { characterRule, fixedCharacter, giraOutcomes, girasOf, giraWinner, isBlocked, MAX_POSITION, spentCharacters } from '../domain/scoring'
import type { Gira, Positions, Tournament, Vehicle } from '../domain/types'

export default function GiraForm({ tournament, gira, onDone }: { tournament: Tournament; gira: Gira | null; onDone: () => void }) {
  const { league, run, nameOf, characterName } = useLeague()
  const isFinal = tournament.entryMode === 'final'
  const others = girasOf(tournament, league.giras).filter((g) => g.id !== gira?.id)
  const [id] = useState(() => gira?.id ?? crypto.randomUUID())
  const [vehicle, setVehicle] = useState<Vehicle>(gira?.vehicle ?? tournament.vehicle ?? 'speeder')
  const rule = characterRule(tournament)
  // En modalidad 'fixed' cada piloto ya trae puesto su personaje.
  const preset = (v: Vehicle): Record<string, string> => rule !== 'fixed' ? {} : Object.fromEntries(
    tournament.playerIds.flatMap((p) => {
      const own = fixedCharacter(tournament, others, v, p)
      return own ? [[p, own]] : []
    }))
  const [characters, setCharacters] = useState<Record<string, string>>(() => gira?.characters ?? preset(vehicle))
  const [races, setRaces] = useState<Positions[]>(() => (isFinal ? [gira?.final ?? {}] : gira?.races.length ? gira.races : [{}]))

  const setPosition = (race: number, player: string, value: string) =>
    setRaces(races.map((r, i) => {
      if (i !== race) return r
      const next = { ...r }
      if (value === '') delete next[player]
      else next[player] = Number(value)
      return next
    }))

  const draft: Gira = {
    id, tournamentId: tournament.id, vehicle, characters,
    order: gira?.order ?? Math.max(0, ...others.map((g) => g.order)) + 1,
    races: isFinal ? [] : races.filter((r) => Object.keys(r).length),
    final: isFinal ? races[0] : null,
  }

  const maxRaces = tournament.racesPerGira ?? Infinity
  const problems: string[] = []
  if (draft.races.length > maxRaces) problems.push(`Este torneo admite máximo ${maxRaces} carreras por gira.`)
  races.forEach((r, i) => {
    const taken = Object.values(r).filter((p) => p > 0)
    if (new Set(taken).size !== taken.length) problems.push(`Hay posiciones repetidas en ${isFinal ? 'el final' : `la carrera ${i + 1}`}.`)
  })
  const missing = tournament.playerIds.filter((p) => races.some((r) => p in r) && !characters[p])
  if (missing.length) problems.push(`Falta el personaje de ${missing.map(nameOf).join(', ')}.`)
  const blocked = tournament.playerIds.filter((p) => characters[p] && isBlocked(tournament, league.giras, draft, p, characters[p], league.characters))
  if (blocked.length) problems.push(`La modalidad no permite el personaje elegido por ${blocked.map(nameOf).join(', ')}.`)
  if (!races.some((r) => Object.keys(r).length)) problems.push('Registra al menos una posición.')

  const spent = spentCharacters(tournament, others)
  const winnerId = giraWinner(tournament, draft)
  const voided = giraOutcomes(tournament, [...others, draft]).find((o) => o.gira.id === id && o.voided)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (problems.length) return
    if (await run(() => store.save('giras', draft))) onDone()
  }

  return (
    <form className="panel" onSubmit={save}>
      <h2>{gira ? `Editar gira ${gira.order}` : `Nueva gira ${draft.order}`}</h2>
      <label>Tipo de gira
        <select value={vehicle} disabled={!!tournament.vehicle} onChange={(e) => { const v = e.target.value as Vehicle; setVehicle(v); setCharacters(preset(v)) }}>
          <option value="speeder">Multiplayer Tour (speeders)</option>
          <option value="pod">Podracing Tour</option>
        </select>
      </label>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Piloto</th><th>Personaje</th>
              {races.map((_, i) => <th key={i}>{isFinal ? 'Posición final' : `Carrera ${i + 1}`}</th>)}
            </tr>
          </thead>
          <tbody>
            {tournament.playerIds.map((p) => (
              <tr key={p}>
                <td>{nameOf(p)}</td>
                <td>
                  <select aria-label={`Personaje de ${nameOf(p)}`} value={characters[p] ?? ''} onChange={(e) => setCharacters({ ...characters, [p]: e.target.value })}>
                    <option value="">Elegir…</option>
                    {league.characters.filter((c) => c.vehicle === vehicle).map((c) => <option key={c.id} value={c.id} disabled={isBlocked(tournament, league.giras, draft, p, c.id, league.characters)}>
                      {c.name}{rule === 'winner' && spent[p]?.includes(c.id) ? ' (ya ganó con él)' : ''}
                    </option>)}
                  </select>
                </td>
                {races.map((r, i) => (
                  <td key={i}>
                    <select aria-label={`Posición de ${nameOf(p)}, carrera ${i + 1}`} value={r[p] ?? ''} onChange={(e) => setPosition(i, p, e.target.value)}>
                      <option value="">—</option>
                      {Array.from({ length: MAX_POSITION }, (_, n) => <option key={n} value={n + 1}>{n + 1}.º</option>)}
                      <option value="0">DNF</option>
                    </select>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!isFinal && (
        <div className="row">
          {races.length < maxRaces && <button type="button" className="ghost" onClick={() => setRaces([...races, {}])}>+ Carrera</button>}
          {races.length > 1 && <button type="button" className="ghost" onClick={() => setRaces(races.slice(0, -1))}>− Quitar última</button>}
        </div>
      )}
      <p className="champion">
        {winnerId
          ? <>🏆 Ganador de la gira: <strong>{nameOf(winnerId)}</strong> con <strong>{characters[winnerId] ? characterName(characters[winnerId]) : '(elige su personaje)'}</strong></>
          : 'Elige personaje y posición de cada piloto: el ganador aparece aquí.'}
      </p>
      {voided?.winnerId && (
        <p className="warn">⚠ {nameOf(voided.winnerId)} ya ganó con {characterName(characters[voided.winnerId])}: esta victoria no contará (los puntos de carrera sí).</p>
      )}
      {problems.map((p) => <p key={p} className="muted">{p}</p>)}
      <div className="row">
        <button disabled={problems.length > 0}>Guardar gira</button>
        <button type="button" className="ghost" onClick={onDone}>Cancelar</button>
      </div>
    </form>
  )
}
