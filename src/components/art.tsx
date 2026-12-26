/* Ilustraciones originales de este proyecto, inspiradas en las carreras galácticas. */
const heroFiles = import.meta.glob<string>('../media/hero.{jpg,png,webp}', { eager: true, query: '?url', import: 'default' })
const characterFiles = import.meta.glob<string>('../media/characters/*.{jpg,png,webp}', { eager: true, query: '?url', import: 'default' })

const galleryFiles = import.meta.glob<string>('../media/gallery/*.{jpg,png,webp}', { eager: true, query: '?url', import: 'default' })
const planetFiles = import.meta.glob<string>('../media/planets/*.{jpg,png,webp,gif}', { eager: true, query: '?url', import: 'default' })
const podracingFiles = import.meta.glob<string>('../media/podracing.{jpg,png,webp}', { eager: true, query: '?url', import: 'default' })

export function PodracingBanner() {
  const image = Object.values(podracingFiles)[0]
  return image ? <img className="banner" src={image} alt="Podracer en carrera dentro de un cañón" /> : null
}

export function Gallery() {
  const images = Object.entries(galleryFiles).sort(([a], [b]) => a.localeCompare(b))
  if (!images.length) return null
  return (
    <section className="band">
      <h2>Galería</h2>
      <div className="gallery">
        {images.map(([path, url]) => (
          <a key={path} href={url} target="_blank" rel="noreferrer">
            <img src={url} alt="Imagen de Galactic Racer" loading="lazy" />
          </a>
        ))}
      </div>
    </section>
  )
}

const characterImage = (id: string) =>
  Object.entries(characterFiles).find(([path]) => path.split('/').pop()?.replace(/\.\w+$/, '') === id)?.[1]

function hash(text: string) {
  let h = 0
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

export function Emblem({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  const image = characterImage(id)
  if (image) return <img className="emblem" src={image} alt={name} width={size} height={size} />
  const hue = hash(id) % 360
  const stripe = 30 + (hash(id + 's') % 40)
  const initials = name.split(/\s+/).filter((w) => /^\w/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <svg className="emblem" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={name}>
      <polygon points="50,2 92,26 92,74 50,98 8,74 8,26" fill={`hsl(${hue} 55% 24%)`} stroke={`hsl(${hue} 80% 62%)`} strokeWidth="5" />
      <path d={`M8 ${stripe + 40} L92 ${stripe} v10 L8 ${stripe + 50} Z`} fill={`hsl(${hue} 80% 62%)`} opacity="0.35" />
      <text x="50" y="64" textAnchor="middle" fontSize="38" fontWeight="800" fill="#fff" fontFamily="Orbitron, sans-serif">{initials}</text>
    </svg>
  )
}

export function Hero() {
  const image = Object.values(heroFiles)[0]
  if (image) return <img className="hero-art" src={image} alt="" />
  return (
    <svg className="hero-art" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070b18" /><stop offset="0.55" stopColor="#3b1d4a" /><stop offset="1" stopColor="#e8772e" />
        </linearGradient>
        <radialGradient id="sun"><stop offset="0" stopColor="#fff6d5" /><stop offset="0.6" stopColor="#ffc45a" /><stop offset="1" stopColor="#ff8a2a" stopOpacity="0" /></radialGradient>
        <linearGradient id="hull" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9d3e3" /><stop offset="1" stopColor="#4a566b" /></linearGradient>
      </defs>
      <rect width="1200" height="420" fill="url(#sky)" />
      {Array.from({ length: 60 }, (_, i) => (
        <circle key={i} cx={(i * 197) % 1200} cy={(i * 83) % 190} r={i % 7 === 0 ? 1.8 : 0.9} fill="#fff" opacity="0.7" />
      ))}
      <circle cx="880" cy="250" r="90" fill="url(#sun)" />
      <circle cx="1020" cy="200" r="52" fill="url(#sun)" />
      <path d="M0 330 L150 250 L230 300 L330 230 L470 330 L640 285 L760 340 L950 270 L1080 320 L1200 280 V420 H0Z" fill="#5a2a2c" />
      <path d="M0 365 Q300 310 620 370 T1200 350 V420 H0Z" fill="#231316" />
      {/* Pod de dos motores */}
      <g transform="translate(360 150)">
        {[0, 90].map((y) => (
          <g key={y} transform={`translate(250 ${y})`}>
            <rect x="0" y="0" width="190" height="34" rx="17" fill="url(#hull)" />
            <rect x="30" y="0" width="10" height="34" fill="#f2b134" />
            <path d="M190 4 l34 13 -34 13Z" fill="#8794a8" />
            <ellipse cx="-6" cy="17" rx="34" ry="9" fill="#6fd6ff" opacity="0.85" />
            <ellipse cx="-44" cy="17" rx="40" ry="4" fill="#6fd6ff" opacity="0.35" />
            <line x1="20" y1={y ? 0 : 34} x2="-130" y2={y ? -36 : 70} stroke="#9aa6b8" strokeWidth="2" />
          </g>
        ))}
        <path d="M300 34 q14 28 -4 56" stroke="#c46bff" strokeWidth="5" fill="none" opacity="0.9" />
        <path d="M40 46 q60 -28 120 0 l-10 26 h-96Z" fill="url(#hull)" />
        <circle cx="96" cy="40" r="14" fill="#f2b134" />
        <path d="M-90 58 h110 M-60 72 h80" stroke="#fff" strokeWidth="3" opacity="0.35" />
      </g>
    </svg>
  )
}

const PLANETS = [
  { name: 'Ando Prime', a: '#e8f4ff', b: '#6d8fb8' }, { name: 'Crait', a: '#ffffff', b: '#b03a32' },
  { name: 'Derven Acos', a: '#c7a6ff', b: '#3d2a66' }, { name: 'Jakku', a: '#f4cf8c', b: '#8a5a2b' },
  { name: 'Lantaana', a: '#9be08a', b: '#1f5c45' }, { name: 'Sentinel I', a: '#aab6c8', b: '#2c3446' },
  { name: 'Tatooine', a: '#ffd98a', b: '#b4561f' },
]

const planetImage = (name: string) => {
  const id = name.toLowerCase().replace(/\s+/g, '-')
  return Object.entries(planetFiles).find(([path]) => path.split('/').pop()?.replace(/\.\w+$/, '') === id)?.[1]
}

export function Planets() {
  return (
    <section className="band">
    <h2>Planetas</h2>
    <ul className="planets" aria-label="Planetas del circuito">
      {PLANETS.map((p) => (
        <li key={p.name}>
          {planetImage(p.name)
            ? <a href={planetImage(p.name)} target="_blank" rel="noreferrer"><img src={planetImage(p.name)} alt={`Planeta ${p.name}`} /></a>
            : <span style={{ background: `radial-gradient(circle at 32% 30%, ${p.a}, ${p.b} 68%, #05070f)` }} />}
          {p.name}
        </li>
      ))}
    </ul>
    </section>
  )
}
