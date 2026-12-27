import { pct, C } from '../api'

export function RiskBadge({ level }) {
  if (!level) return <span className="badge none">Not assessed</span>
  return <span className={`badge ${level.toLowerCase()}`}>{level} risk</span>
}

// Semicircle gauge showing the predicted probability of being at risk
export function RiskGauge({ probability, level }) {
  const p = Math.max(0, Math.min(1, probability ?? 0))
  const r = 80, cx = 100, cy = 95
  const angle = Math.PI * (1 - p)
  const x = cx + r * Math.cos(angle), y = cy - r * Math.sin(angle)
  const large = 0
  const color = { High: C.high, Medium: C.medium, Low: C.low }[level] || C.muted
  return (
    <div className="gauge">
      <svg viewBox="0 0 200 110" role="img" aria-label={`Risk ${pct(p)}`}>
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} className="gauge-track" />
        {p > 0 && <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 ${large} 1 ${x} ${y}`} stroke={color} className="gauge-fill" />}
      </svg>
      <div className="gauge-label">
        <strong style={{ color }}>{pct(p)}</strong>
        <span>chance of academic risk</span>
      </div>
    </div>
  )
}
