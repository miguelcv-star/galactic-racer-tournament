import { useState, type FormEvent } from 'react'
import { Emblem } from '../components/art'
import { slug } from '../data/characters'
import { useLeague } from '../data/context'
import { REPO, store } from '../data/store'
import type { Vehicle } from '../domain/types'

export default function Settings() {
  const { league, session, run } = useLeague()
  const [player, setPlayer] = useState('')
  const [character, setCharacter] = useState('')
  const [vehicle, setVehicle] = useState<Vehicle>('speeder')
  const [token, setToken] = useState('')

  const addPlayer = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => store.save('players', { id: crypto.randomUUID(), name: player.trim() } as { id: string }))) setPlayer('')
  }
  const addCharacter = async (e: FormEvent) => {
    e.preventDefault()
    const id = slug(character)
    if (!id || league.characters.some((c) => c.id === id)) return
    if (await run(() => store.save('characters', { id, name: character.trim(), vehicle } as { id: string }))) setCharacter('')
  }
  const connect = async (e: FormEvent) => {
    e.preventDefault()
    if (await run(() => store.connect(token.trim()))) setToken('')
  }
  const inUse = (id: string) => league.tournaments.some((t) => t.playerIds.includes(id))

  return (
    <>
      <h1>{session.canEdit ? 'Ajustes' : 'Modo editor'}</h1>
      {session.canEdit && (
        <section className="panel">
          <h2>Pilotos</h2>
          <ul className="spent">
            {league.players.map((p) => (
              <li key={p.id}>
                <Emblem id={p.id} name={p.name} size={32} />{p.name}
                {session.canEdit && !inUse(p.id) && <button className="ghost" onClick={() => run(() => store.remove('players', p.id))}>Quitar</button>}
              </li>
            ))}
          </ul>
          {session.canEdit && (
            <form className="row" onSubmit={addPlayer}>
              <input aria-label="Nombre del piloto" value={player} onChange={(e) => setPlayer(e.target.value)} placeholder="Nombre o apodo" required />
              <button>Agregar piloto</button>
            </form>
          )}
        </section>
      )}

      <section className="panel">
        <h2>{session.canEdit ? 'Modo editor' : 'Activar'}</h2>
        {session.canEdit ? (
          <>
            <p>Este navegador puede publicar resultados.</p>
            <button className="ghost" onClick={() => confirm('¿Quitar el token de este navegador?') && run(() => store.disconnect())}>Quitar token</button>
          </>
        ) : (
          <>
            <p className="muted">
              Solo para quien administra la liga. Crea un <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">token de GitHub</a> limitado
              a {REPO}, con el permiso Contents en «Read and write». Se guarda únicamente en este navegador.
            </p>
            <form className="row" onSubmit={connect}>
              <input type="password" autoComplete="off" aria-label="Token de GitHub" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" required />
              <button>Activar</button>
            </form>
          </>
        )}
      </section>

      {session.canEdit && (
        <section className="panel">
          <h2>Personajes</h2>
          {(['speeder', 'pod'] as const).map((v) => (
            <div key={v}>
              <h3>{v === 'pod' ? 'Podracers' : 'Speeders'}</h3>
              <ul className="roster">
                {league.characters.filter((c) => c.vehicle === v).map((c) => (
                  <li key={c.id}><Emblem id={c.id} name={c.name} size={56} /><strong>{c.name}</strong><span className="muted">{c.style}</span></li>
                ))}
              </ul>
            </div>
          ))}
          {session.canEdit && (
            <form className="row" onSubmit={addCharacter}>
              <input aria-label="Nuevo personaje" value={character} onChange={(e) => setCharacter(e.target.value)} placeholder="Nuevo personaje" required />
              <select aria-label="Tipo" value={vehicle} onChange={(e) => setVehicle(e.target.value as Vehicle)}>
                <option value="speeder">Speeder</option><option value="pod">Podracer</option>
              </select>
              <button>Agregar</button>
            </form>
          )}
        </section>
      )}
    </>
  )
}
