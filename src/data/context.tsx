import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { League, Season } from '../domain/types'
import { DEFAULT_CHARACTERS } from './characters'
import { store, type Session } from './store'

interface Value {
  league: League
  session: Session
  /** Ejecuta una escritura y muestra el error si falla. */
  run: (action: () => Promise<unknown>) => Promise<boolean>
  nameOf: (playerId: string) => string
  characterName: (id: string) => string
  activeSeason: Season | undefined
}

const Context = createContext<Value | null>(null)

export function LeagueProvider({ children }: { children: ReactNode }) {
  const [league, setLeague] = useState<League | null>(null)
  const [session, setSession] = useState<Session>({ name: null, canEdit: false, isAdmin: false })
  const [error, setError] = useState('')

  useEffect(() => store.watch(setLeague, (e) => setError(`No se pudieron leer los datos: ${e.message}`)), [])
  useEffect(() => store.watchSession(setSession), [])

  const run = async (action: () => Promise<unknown>) => {
    setError('')
    try {
      await action()
      return true
    } catch (e) {
      setError(`No se pudo completar: ${(e as Error).message}`)
      return false
    }
  }

  if (!league) return <p className="loading">{error || 'Saltando al hiperespacio…'}</p>

  const characters = [...DEFAULT_CHARACTERS, ...league.characters]
  const value: Value = {
    league: {
      ...league,
      characters,
      players: [...league.players].sort((a, b) => a.name.localeCompare(b.name)),
    },
    session,
    run,
    nameOf: (id) => league.players.find((p) => p.id === id)?.name ?? '¿?',
    characterName: (id) => characters.find((c) => c.id === id)?.name ?? '—',
    activeSeason: league.seasons.find((s) => s.status === 'active'),
  }

  return (
    <Context.Provider value={value}>
      {error && <div className="error" role="alert">{error}<button onClick={() => setError('')}>✕</button></div>}
      {children}
    </Context.Provider>
  )
}

export const useLeague = () => useContext(Context)!
