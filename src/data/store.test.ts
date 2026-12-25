import { describe, expect, it } from 'vitest'
import { createStore, emptyLeague } from './store'

const encode = (value: unknown) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
const decode = (data: string) =>
  JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0))))

/** GitHub simulado: un archivo con sha que rechaza escrituras desactualizadas. */
function fake() {
  const repo = { sha: 'v1', league: emptyLeague() }
  const data = new Map<string, string>()
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  }
  const request = (async (url: string, init: RequestInit = {}) => {
    const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
    if (url.startsWith('datos.json')) return reply(repo.league)
    const auth = (init.headers as Record<string, string>).Authorization
    if (auth !== 'Bearer bueno' && auth !== 'Bearer lectura') return reply({}, 401)
    if (!url.includes('/contents/')) return reply({ permissions: { push: auth === 'Bearer bueno' } })
    if (init.method !== 'PUT') return reply({ sha: repo.sha, content: encode(repo.league) })
    const body = JSON.parse(init.body as string)
    if (body.sha !== repo.sha) return reply({}, 409)
    repo.league = decode(body.content)
    repo.sha += '+'
    return reply({ content: { sha: repo.sha } })
  }) as typeof fetch
  return { repo, storage, request }
}

const piloto = { id: 'p1', name: 'Íñigo' }

describe('datos publicados', () => {
  it('sin token solo se puede consultar', async () => {
    const f = fake()
    const store = createStore(f.request, f.storage)
    await store.load()
    expect(store.getState().canEdit).toBe(false)
    await expect(store.save('players', piloto)).rejects.toThrow()
  })
  it('rechaza un token sin permiso de escritura', async () => {
    const f = fake()
    const store = createStore(f.request, f.storage)
    await expect(store.connect('lectura')).rejects.toThrow()
    await expect(store.connect('malo')).rejects.toThrow()
  })
  it('guarda un borrador, lo conserva al recargar y lo publica con acentos', async () => {
    const f = fake()
    const first = createStore(f.request, f.storage)
    await first.connect('bueno')
    await first.save('players', piloto)
    expect(f.repo.league.players).toEqual([])

    const reloaded = createStore(f.request, f.storage)
    await reloaded.load()
    expect(reloaded.getState()).toMatchObject({ dirty: true, canEdit: true })
    await reloaded.publish()
    expect(f.repo.league.players).toEqual([piloto])
    expect(reloaded.getState()).toMatchObject({ dirty: false, error: '' })
  })
  it('no pisa lo publicado desde otro dispositivo', async () => {
    const f = fake()
    const store = createStore(f.request, f.storage)
    await store.connect('bueno')
    await store.save('players', piloto)
    f.repo.sha = 'otro'
    await store.publish()
    expect(store.getState().error).toContain('otro dispositivo')
    expect(store.getState().dirty).toBe(true)
    expect(f.repo.league.players).toEqual([])
    await store.discard()
    expect(store.getState()).toMatchObject({ dirty: false, error: '' })
  })
})
