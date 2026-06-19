interface LegendItem { label: string; color: string }

const ITEMS: LegendItem[] = [
  { label: 'Target',     color: '#00f5d4' },
  { label: 'Port',       color: '#38bdf8' },
  { label: 'Endpoint',   color: '#818cf8' },
  { label: 'Technology', color: '#f59e0b' },
  { label: 'Finding',    color: '#ef4444' },
  { label: 'CVE',        color: '#dc2626' },
  { label: 'Parameter',  color: '#34d399' },
]

export function GraphLegend() {
  return (
    <div className="graph-legend">
      {ITEMS.map(({ label, color }) => (
        <div key={label} className="graph-legend-item">
          <span className="graph-legend-dot" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
          <span className="graph-legend-label">{label}</span>
        </div>
      ))}
    </div>
  )
}
