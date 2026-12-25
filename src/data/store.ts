import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import {
  collection, deleteDoc, doc, getDoc, getFirestore, onSnapshot, serverTimestamp, setDoc,
} from 'firebase/firestore'
import type { League } from '../domain/types'
import { firebaseConfig } from './firebaseConfig'

export type CollectionName = keyof League
export interface Session { name: string | null; canEdit: boolean; isAdmin: boolean }
export interface Member { email: string; role: 'admin' | 'member' }

export interface Store {
  demo: boolean
  watch(onData: (league: League) => void, onError: (e: Error) => void): () => void
  watchSession(onSession: (s: Session) => void): () => void
  save(name: CollectionName, item: { id: string }): Promise<void>
  remove(name: CollectionName, id: string): Promise<void>
  login(): Promise<void>
  logout(): Promise<void>
  watchMembers(onData: (m: Member[]) => void): () => void
  saveMember(m: Member): Promise<void>
  removeMember(email: string): Promise<void>
}

const NAMES: CollectionName[] = ['players', 'characters', 'seasons', 'tournaments', 'giras']
const emptyLeague = (): League => ({ players: [], characters: [], seasons: [], tournaments: [], giras: [] })

function localStore(): Store {
  const KEY = 'liga-outer-rim'
  const listeners = new Set<(l: League) => void>()
  const read = (): League => {
    try {
      return { ...emptyLeague(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
    } catch {
      return emptyLeague()
    }
  }
  const write = (league: League) => {
    localStorage.setItem(KEY, JSON.stringify(league))
    listeners.forEach((l) => l(league))
  }
  const update = (name: CollectionName, change: (items: { id: string }[]) => { id: string }[]) => {
    const league = read()
    write({ ...league, [name]: change(league[name]) })
  }
  return {
    demo: true,
    watch(onData) {
      listeners.add(onData)
      onData(read())
      return () => { listeners.delete(onData) }
    },
    watchSession(onSession) {
      onSession({ name: 'Demo', canEdit: true, isAdmin: true })
      return () => {}
    },
    async save(name, item) {
      update(name, (items) =>
        items.some((x) => x.id === item.id) ? items.map((x) => (x.id === item.id ? item : x)) : [...items, item])
    },
    async remove(name, id) { update(name, (items) => items.filter((x) => x.id !== id)) },
    async login() {},
    async logout() {},
    watchMembers(onData) { onData([]); return () => {} },
    async saveMember() {},
    async removeMember() {},
  }
}

function cloudStore(config: NonNullable<typeof firebaseConfig>): Store {
  const app = initializeApp(config)
  const auth = getAuth(app)
  const db = getFirestore(app)
  return {
    demo: false,
    watch(onData, onError) {
      const league = emptyLeague() as unknown as Record<CollectionName, unknown[]>
      const pending = new Set<CollectionName>(NAMES)
      const stops = NAMES.map((name) =>
        onSnapshot(collection(db, name), (snap) => {
          league[name] = snap.docs.map((d) => ({ ...d.data(), id: d.id }))
          pending.delete(name)
          if (!pending.size) onData({ ...league } as unknown as League)
        }, onError))
      return () => stops.forEach((stop) => stop())
    },
    watchSession(onSession) {
      return onAuthStateChanged(auth, async (user) => {
        if (!user?.email) return onSession({ name: null, canEdit: false, isAdmin: false })
        const name = user.displayName ?? 'Piloto'
        try {
          const member = await getDoc(doc(db, 'members', user.email.toLowerCase()))
          onSession({ name, canEdit: member.exists(), isAdmin: member.data()?.role === 'admin' })
        } catch {
          onSession({ name, canEdit: false, isAdmin: false })
        }
      })
    },
    async save(name, item) {
      const { id, ...data } = item
      await setDoc(doc(db, name, id), { ...data, updatedBy: auth.currentUser?.uid, updatedAt: serverTimestamp() })
    },
    async remove(name, id) { await deleteDoc(doc(db, name, id)) },
    async login() { await signInWithPopup(auth, new GoogleAuthProvider()) },
    async logout() { await signOut(auth) },
    watchMembers(onData) {
      return onSnapshot(collection(db, 'members'),
        (snap) => onData(snap.docs.map((d) => ({ email: d.id, role: d.data().role }))),
        () => onData([]))
    },
    async saveMember(m) { await setDoc(doc(db, 'members', m.email), { role: m.role }) },
    async removeMember(email) { await deleteDoc(doc(db, 'members', email)) },
  }
}

export const store: Store = firebaseConfig ? cloudStore(firebaseConfig) : localStore()
