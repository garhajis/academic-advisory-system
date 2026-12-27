import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, pct, fmtDate } from '../api'
import { useAuth } from '../auth'
import { RiskBadge } from '../components/Risk'

export default function AdvisorDashboard() {
  const { user } = useAuth()
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')

  useEffect(() => { api('/advisor/students').then(setRows).catch((e) => setError(e.message)) }, [])

  const counts = useMemo(() => {
    const c = { High: 0, Medium: 0, Low: 0 }
    rows?.forEach((r) => r.risk_level && c[r.risk_level]++)
    return c
  }, [rows])

  if (error) return <div className="alert">{error}</div>
  if (!rows) return <div className="loading">Loading students...</div>

  const shown = rows.filter((r) =>
    (filter === 'All' || r.risk_level === filter) &&
    `${r.full_name} ${r.reg_no}`.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>{user.role === 'admin' ? 'All students' : 'My students'}</h1>
          <p className="muted">Students are sorted by predicted risk so the ones who need help most come first.</p>
        </div>
      </div>

      <div className="grid four">
        <div className="stat"><span>Total students</span><strong>{rows.length}</strong></div>
        <div className="stat high"><span>High risk</span><strong>{counts.High}</strong></div>
        <div className="stat medium"><span>Medium risk</span><strong>{counts.Medium}</strong></div>
        <div className="stat low"><span>Low risk</span><strong>{counts.Low}</strong></div>
      </div>

      <div className="card">
        <div className="toolbar">
          <input placeholder="Search name or reg. no." value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="tabs">
            {['All', 'High', 'Medium', 'Low'].map((f) => (
              <button key={f} className={filter === f ? 'active' : ''} onClick={() => setFilter(f)}>{f}</button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Student</th><th>Reg. no.</th><th>Programme</th><th>Year</th>
                {user.role === 'admin' && <th>Advisor</th>}<th>Risk</th><th>Assessed</th><th></th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.full_name}</strong></td>
                  <td>{r.reg_no}</td>
                  <td className="muted small">{r.programme}</td>
                  <td>{r.year_of_study}</td>
                  {user.role === 'admin' && <td>{r.advisor_name || '-'}</td>}
                  <td><RiskBadge level={r.risk_level} /> {r.risk_probability != null && <span className="muted small">{pct(r.risk_probability)}</span>}</td>
                  <td className="muted small">{fmtDate(r.assessed_at)}</td>
                  <td><Link className="btn small" to={`/advisor/students/${r.id}`}>View</Link></td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={8} className="muted center">No students match.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
