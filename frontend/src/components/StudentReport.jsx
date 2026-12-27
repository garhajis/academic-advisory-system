import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { RiskBadge, RiskGauge } from './Risk'
import { fmtDate, pct, C } from '../api'

const INDICATORS = [
  ['attendance_rate', 'Attendance', '%'],
  ['cat_avg', 'CAT average', '%'],
  ['assignment_avg', 'Assignments', '%'],
  ['prev_gpa', 'Previous GPA', ''],
  ['study_hours', 'Study hrs/week', ''],
  ['units_failed', 'Failed units', ''],
]

// Shared view of one student's latest assessment, trend, advice and notes
export default function StudentReport({ data }) {
  const { latest, history, notes } = data
  const trend = history.map((h) => ({
    semester: h.semester,
    'Risk %': Math.round((h.risk_probability ?? 0) * 100),
    'Attendance %': h.attendance_rate,
    'CAT %': h.cat_avg,
  }))

  if (!latest) {
    return <div className="card empty">No academic records yet. Submit your first semester record to get an assessment.</div>
  }

  return (
    <>
      <div className="grid two">
        <div className="card">
          <div className="card-head">
            <h3>Current risk assessment</h3>
            <RiskBadge level={latest.risk_level} />
          </div>
          <RiskGauge probability={latest.risk_probability} level={latest.risk_level} />
          <p className="muted small center">{latest.semester} · assessed {fmtDate(latest.created_at)} · {latest.model_name}</p>
        </div>
        <div className="card">
          <h3>Latest indicators</h3>
          <div className="indicators">
            {INDICATORS.map(([k, label, unit]) => (
              <div key={k} className="indicator">
                <span>{label}</span>
                <strong>{latest[k]}{unit}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Personalised recommendations</h3>
        <ul className="recs">
          {latest.recommendations.map((r, i) => (
            <li key={i} className={r.area === 'Priority' ? 'priority' : ''}>
              <span className="rec-area">{r.area}</span>
              <p>{r.advice}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Progress over time</h3>
          {trend.length > 1 ? (
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.line} />
                <XAxis dataKey="semester" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="linear" dataKey="Risk %" stroke={C.high} strokeWidth={2.5} />
                <Line type="linear" dataKey="Attendance %" stroke={C.primary} strokeWidth={2} />
                <Line type="linear" dataKey="CAT %" stroke={C.low} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="muted">The trend appears once there are two or more semester records.</p>}
        </div>
        <div className="card">
          <h3>Advisor notes</h3>
          {notes.length === 0 ? <p className="muted">No notes from your advisor yet.</p> : (
            <ul className="notes">
              {notes.map((n) => (
                <li key={n.id}>
                  <p>{n.note}</p>
                  <small>{n.advisor_name} · {fmtDate(n.created_at)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <h3>Assessment history</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Semester</th><th>Attendance</th><th>CAT</th><th>Assign.</th><th>GPA</th><th>Study hrs</th><th>Failed</th><th>Risk</th></tr>
            </thead>
            <tbody>
              {[...history].reverse().map((h) => (
                <tr key={h.id}>
                  <td>{h.semester}</td><td>{h.attendance_rate}%</td><td>{h.cat_avg}%</td><td>{h.assignment_avg}%</td>
                  <td>{h.prev_gpa}</td><td>{h.study_hours}</td><td>{h.units_failed}</td>
                  <td><RiskBadge level={h.risk_level} /> <span className="muted small">{pct(h.risk_probability ?? 0)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
