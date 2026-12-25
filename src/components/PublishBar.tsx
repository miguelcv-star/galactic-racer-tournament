import { useState, useSyncExternalStore } from 'react'
import { store } from '../data/store'

export function PublishBar() {
  const { canEdit, dirty, publishing } = useSyncExternalStore(store.subscribe, store.getState)
  const [published, setPublished] = useState(false)
  if (!canEdit) return null

  const publish = async () => {
    await store.publish()
    setPublished(!store.getState().dirty)
  }

  if (!dirty) {
    return published ? <p className="notice">✓ Publicado. Los demás lo verán en uno o dos minutos.</p> : null
  }
  return (
    <div className="notice publish">
      <span>Tienes cambios sin publicar.</span>
      <button disabled={publishing} onClick={publish}>{publishing ? 'Publicando…' : 'Publicar'}</button>
      <button className="ghost" disabled={publishing} onClick={() => confirm('¿Descartar los cambios sin publicar?') && store.discard()}>Descartar</button>
    </div>
  )
}
