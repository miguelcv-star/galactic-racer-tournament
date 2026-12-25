import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import { useState } from 'react'
import type { League, Season } from '../domain/types'
import { DEFAULT_CHARACTERS } from './characters'
import { store } from './store'

interface Value {
  league: League
  session: { canEdit: boolean }
  /** Ejecuta un cambio y muestra el error si falla. */
  run: (action: () => Promise<unknown>) => Promise<boolean>
  nameOf: (playerId: string) => string
  characterName: (id: string) => string
  activeSeason: Season | undefined
}

const Context = createContext<Value | null>(null)

export function LeagueProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(store.subscribe, store.getState)
  const [failure, setFailure] = useState('')

  useEffect(() => { store.load() }, [])
  useEffect(() => {
    if (!state.dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [state.dirty])

  const run = async (action: () => Promise<unknown>) => {
    setFailure('')
    try {
      await action()
      return true
    } catch (e) {
      setFailure((e as Error).message)
      return false
    }
  }

  const error = failure || state.error
  if (!state.league) return <p className="loading">{error || 'Saltando al hiperespacio…'}</p>

  const league = state.league
  const characters = [...DEFAULT_CHARACTERS, ...league.characters]
  const value: Value = {
    league: {
      ...league,
      characters,
      players: [...league.players].sort((a, b) => a.name.localeCompare(b.name)),
    },
    session: { canEdit: state.canEdit },
    run,
    nameOf: (id) => league.players.find((p) => p.id === id)?.name ?? '¿?',
    characterName: (id) => characters.find((c) => c.id === id)?.name ?? '—',
    activeSeason: league.seasons.find((s) => s.status === 'active'),
  }

  return (
    <Context.Provider value={value}>
      {error && <div className="error" role="alert">{error}<button onClick={() => { setFailure(''); store.clearError() }}>✕</button></div>}
      {children}
    </Context.Provider>
  )
}

export const useLeague = () => useContext(Context)!
