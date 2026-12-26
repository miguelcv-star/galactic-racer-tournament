import { useState } from 'react'

/** Paleta categórica validada para fondo oscuro (orden fijo). */
export const SERIES = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767']
export const seriesColor = (index: number) => SERIES[index] ?? '#8b93a7'

export function Bars({ data, unit = '' }: { data: { label: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="bars">
      {data.map((d) => (
        <li key={d.label} title={`${d.label}: ${d.value}${unit}`}>
          <span className="bar-label">{d.label}</span>
          <span className="bar-track"><span className="bar-fill" style={{ width: `${(d.value / max) * 100}%` }} /></span>
          <span className="bar-value">{d.value}</span>
        </li>
      ))}
    </ul>
  )
}

interface Series { id: string; name: string; color: string; values: number[]; positions: number[][] }

export function Lines({ labels, series }: { labels: string[]; series: Series[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 640, H = 280, L = 44, R = 12, T = 12, B = 28
  const max = Math.max(1, ...series.flatMap((s) => s.values))
  const step = Math.pow(10, Math.floor(Math.log10(max)))
  const top = Math.ceil(max / step) * step
  const x = (i: number) => (labels.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (labels.length - 1))
  const y = (v: number) => T + (H - T - B) * (1 - v / top)
  const active = hover ?? labels.length - 1

  return (
    <div className="chart">
      <ul className="legend">
        {series.map((s) => <li key={s.id}><i style={{ background: s.color }} />{s.name}</li>)}
      </ul>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Puntos acumulados por gira"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          const px = ((e.clientX - box.left) / box.width) * W
          const i = Math.round(((px - L) / (W - L - R)) * (labels.length - 1))
          setHover(Math.max(0, Math.min(labels.length - 1, i)))
        }}
        onPointerLeave={() => setHover(null)}
      >
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} className="grid" />
            <text x={L - 6} y={y(top * f) + 4} textAnchor="end">{Math.round(top * f)}</text>
          </g>
        ))}
        <text x={L} y={H - 8}>1</text>
        {labels.length > 1 && <text x={W - R} y={H - 8} textAnchor="end">{labels.length}</text>}
        <text x={(L + W - R) / 2} y={H - 8} textAnchor="middle">giras disputadas</text>
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="crosshair" />}
        {series.map((s) => (
          <g key={s.id}>
            <polyline fill="none" stroke={s.color} strokeWidth="2" points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
            <circle cx={x(active)} cy={y(s.values[active])} r="4.5" fill={s.color} stroke="var(--panel)" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <div className="readout">
        <strong>{labels[active]}</strong>
        {[...series].sort((a, b) => b.values[active] - a.values[active]).map((s) => (
          <span key={s.id}><i style={{ background: s.color }} />{s.name}: {s.values[active]}</span>
        ))}
      </div>
      <details>
        <summary>Ver como tabla</summary>
        <p className="muted">Posiciones en cada gira y, debajo, los puntos acumulados.</p>
        <div className="scroll">
          <table>
            <thead><tr><th>Gira</th>{series.map((s) => <th key={s.id}>{s.name}</th>)}</tr></thead>
            <tbody>
              {labels.map((label, i) => (
                <tr key={label + i}><td>{label}</td>{series.map((s) => <td key={s.id}>
                  {s.positions[i].length ? s.positions[i].map((p) => (p ? `${p}.º` : 'DNF')).join(' · ') : '—'}
                  <small>{s.values[i]} pts</small>
                </td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
