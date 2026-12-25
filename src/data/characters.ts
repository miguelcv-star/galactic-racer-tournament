import type { Character } from '../domain/types'

const speeder = (name: string, style: string): Character => ({ id: slug(name), name, style, vehicle: 'speeder' })
const pod = (name: string): Character => ({ id: slug(name), name, vehicle: 'pod' })

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Plantilla según guías de la comunidad (dic. 2026). Se pueden añadir más en Ajustes. */
export const DEFAULT_CHARACTERS: Character[] = [
  speeder('Shade', 'Ramjet Rider'), speeder('Katja Mox', 'Tech Expert'), speeder('Griff Halloran', 'Afterburner'),
  speeder('Ary Quill', 'Redliner'), speeder('Soren Zaks', 'Engineer'), speeder('Nik Skandaro', 'Survivor'),
  speeder('Goli & O2-R0', 'Clean Racer'), speeder('Fola Kanjen', 'Tenacious'), speeder('Sen Fira', 'Slipstreamer'),
  speeder('Biddy Blas', 'Firebug'), speeder('Malis Vazosk', 'Brawler'), speeder('Lyren Shok', 'Stunt Runner'),
  speeder('Kestar Bool', 'Weaponised'),
  pod('Sebulba'), pod('Ben Quadinaros'), pod('Gasgano'), pod('Dud Bolt'), pod('Ody Mandrell'),
  pod('Teemto Pagalies'), pod('Clegg Holdfast'), pod('Mawhonic'),
]
