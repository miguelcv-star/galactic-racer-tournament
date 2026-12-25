/**
 * Sin base de datos: lo publicado es `public/datos.json` en el repositorio.
 * Quien tiene un token de GitHub edita un borrador local y lo publica con un commit.
 */
import type { League } from '../domain/types'

export const REPO = 'miguelcv-star/galactic-racer-tournament'
const FILE_URL = `https://api.github.com/repos/${REPO}/contents/public/datos.json`
const TOKEN_KEY = 'liga-outer-rim:token'
const DRAFT_KEY = 'liga-outer-rim:borrador'

export type CollectionName = keyof League

export interface State {
  league: League | null
  /** Hay un token válido en este navegador. */
  canEdit: boolean
  /** Hay cambios sin publicar. */
  dirty: boolean
  publishing: boolean
  error: string
}

interface Draft { league: League; sha: string }

export const emptyLeague = (): League => ({ players: [], characters: [], seasons: [], tournaments: [], giras: [] })

const toBase64 = (text: string) => btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''))
const fromBase64 = (data: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(data.replace(/\s/g, '')), (c) => c.charCodeAt(0)))

export function createStore(
  request: typeof fetch,
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>,
) {
  let state: State = { league: null, canEdit: false, dirty: false, publishing: false, error: '' }
  let sha = ''
  const listeners = new Set<() => void>()
  const set = (change: Partial<State>) => {
    state = { ...state, ...change }
    listeners.forEach((l) => l())
  }

  const github = async (token: string, init: RequestInit = {}) => {
    const response = await request(FILE_URL, {
      ...init,
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    })
    if (response.ok) return response.json()
    if (response.status === 401) throw new Error('El token no es válido o caducó.')
    if (response.status === 403 || response.status === 404) throw new Error(`El token no tiene permiso sobre ${REPO}.`)
    if (response.status === 409) {
      throw new Error('Los datos publicados cambiaron desde otro dispositivo. Descarta tus cambios para cargarlos.')
    }
    throw new Error(`GitHub respondió ${response.status}.`)
  }

  const readDraft = (): Draft | null => {
    try {
      return JSON.parse(storage.getItem(DRAFT_KEY) ?? 'null')
    } catch {
      return null
    }
  }

  const readPublic = async (): Promise<League> => {
    const response = await request(`datos.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!response.ok) throw new Error(`No se pudieron leer los datos (${response.status}).`)
    return { ...emptyLeague(), ...(await response.json()) }
  }

  const readRepo = async (token: string) => {
    const file = await github(token)
    return { sha: file.sha as string, league: { ...emptyLeague(), ...JSON.parse(fromBase64(file.content)) } as League }
  }

  async function load() {
    const token = storage.getItem(TOKEN_KEY)
    try {
      if (token) {
        const repo = await readRepo(token)
        const draft = readDraft()
        sha = draft?.sha ?? repo.sha
        set({ league: draft?.league ?? repo.league, canEdit: true, dirty: !!draft, error: '' })
        return
      }
      set({ league: await readPublic(), canEdit: false, dirty: false, error: '' })
    } catch (e) {
      // Si el token falla, la página sigue sirviendo para consultar.
      const error = (e as Error).message
      try {
        set({ league: await readPublic(), canEdit: false, dirty: false, error })
      } catch {
        set({ error })
      }
    }
  }

  function change(name: CollectionName, update: (items: { id: string }[]) => { id: string }[]) {
    if (!state.canEdit || !state.league) throw new Error('Necesitas el token para editar.')
    const league = { ...state.league, [name]: update(state.league[name]) } as League
    storage.setItem(DRAFT_KEY, JSON.stringify({ league, sha } satisfies Draft))
    set({ league, dirty: true })
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    load,
    clearError: () => set({ error: '' }),

    async save(name: CollectionName, item: { id: string }) {
      change(name, (items) =>
        items.some((x) => x.id === item.id) ? items.map((x) => (x.id === item.id ? item : x)) : [...items, item])
    },
    async remove(name: CollectionName, id: string) {
      change(name, (items) => items.filter((x) => x.id !== id))
    },

    async publish() {
      const token = storage.getItem(TOKEN_KEY)
      const league = state.league
      if (!token || !league || !state.dirty || state.publishing) return
      set({ publishing: true, error: '' })
      try {
        const result = await github(token, {
          method: 'PUT',
          body: JSON.stringify({
            message: 'Publicar resultados',
            content: toBase64(`${JSON.stringify(league, null, 2)}\n`),
            sha,
          }),
        })
        sha = result.content.sha
        // Si se editó algo mientras se publicaba, ese cambio sigue pendiente.
        if (state.league === league) {
          storage.removeItem(DRAFT_KEY)
          set({ publishing: false, dirty: false })
        } else {
          storage.setItem(DRAFT_KEY, JSON.stringify({ league: state.league!, sha } satisfies Draft))
          set({ publishing: false })
        }
      } catch (e) {
        set({ publishing: false, error: (e as Error).message })
      }
    },

    async discard() {
      storage.removeItem(DRAFT_KEY)
      await load()
    },

    /** Comprueba el token antes de guardarlo. Leer no basta: hace falta permiso de escritura. */
    async connect(token: string) {
      const response = await request(`https://api.github.com/repos/${REPO}`, {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
      })
      if (!response.ok || !(await response.json()).permissions?.push) {
        throw new Error(`El token no es válido o no puede escribir en ${REPO}.`)
      }
      storage.setItem(TOKEN_KEY, token)
      await load()
    },

    async disconnect() {
      storage.removeItem(TOKEN_KEY)
      await load()
    },
  }
}

export const store = createStore(
  (...args) => fetch(...args),
  typeof localStorage === 'undefined' ? { getItem: () => null, setItem() {}, removeItem() {} } : localStorage,
)
