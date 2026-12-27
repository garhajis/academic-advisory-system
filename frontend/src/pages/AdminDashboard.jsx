import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell, Legend } from 'recharts'
import { api, fmtDate, C } from '../api'

const RISK_COLORS = { High: C.high, Medium: C.medium, Low: C.low, 'Not assessed': C.muted }
const PROGRAMMES = [
  'Bachelor of Business Information Technology',
  'BSc Computer Science',
  'BSc Information Technology',
  'Diploma in Information Technology',
  'Diploma in Business Management',
]
const EMPTY_USER = { role: 'student', full_name: '', email: '', password: '', reg_no: '',
  programme: PROGRAMMES[0], year_of_study: 1, advisor_id: '' }
const LABELS = { attendance_rate: 'Attendance', cat_avg: 'CAT avg', assignment_avg: 'Assignments',
  prev_gpa: 'Prev. GPA', study_hours: 'Study hrs', units_failed: 'Failed units' }

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [model, setModel] = useState(null)
  const [users, setUsers] = useState([])
  const [error, setError] = useState('')
  const [training, setTraining] = useState(false)
  const [advisors, setAdvisors] = useState([])
  const [newUser, setNewUser] = useState(EMPTY_USER)
  const [userMsg, setUserMsg] = useState(null)
  const [saving, setSaving] = useState(false)
  const setField = (k) => (e) => setNewUser({ ...newUser, [k]: e.target.value })

  const load = () => Promise.all([
    api('/admin/stats').then(setStats),
    api('/admin/model').then(setModel).catch(() => setModel(null)),
    api('/admin/users').then(setUsers),
    api('/admin/advisors').then(setAdvisors),
  ]).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const retrain = async () => {
    setTraining(true)
    try { setModel(await api('/admin/retrain', { method: 'POST' })) }
    catch (e) { alert(e.message) } finally { setTraining(false) }
  }

  const addUser = async (e) => {
    e.preventDefault(); setUserMsg(null); setSaving(true)
    try {
      const res = await api('/admin/users', { method: 'POST', body: newUser })
      setUserMsg({ ok: true, text: `${res.message}: ${newUser.full_name} can now log in with ${newUser.email.toLowerCase()} and the password you set.` })
      setNewUser({ ...EMPTY_USER, role: newUser.role })
      api('/admin/users').then(setUsers)
      api('/admin/advisors').then(setAdvisors)
      api('/admin/stats').then(setStats)
    } catch (err) { setUserMsg({ ok: false, text: err.message }) } finally { setSaving(false) }
  }

  if (error) return <div className="alert">{error}</div>
  if (!stats) return <div className="loading">Loading overview...</div>

  const riskData = ['High', 'Medium', 'Low', 'Not assessed'].map((name) => ({ name, value: stats.risk_distribution[name] || 0 }))
  const modelData = (model?.results ?? model?.models ?? []).map((r) => ({ name: r.model || r.name || 'Logistic Regression', F1: r.f1, 'ROC-AUC': r.roc_auc, Accuracy: r.accuracy }))
  const importance = (model?.feature_importance || model?.coefficients)
   ? Object.entries(model?.feature_importance || model?.coefficients).map(([k, v]) => ({ name: LABELS[k] || k, value: v }))
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    : []

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>System overview</h1>
          <p className="muted">Users, risk distribution, model performance and feedback.</p>
        </div>
      </div>

      <div className="grid four">
        <div className="stat"><span>Students</span><strong>{stats.users.student || 0}</strong></div>
        <div className="stat"><span>Advisors</span><strong>{stats.users.advisor || 0}</strong></div>
        <div className="stat"><span>Assessments run</span><strong>{stats.assessments}</strong></div>
        <div className="stat"><span>Avg. feedback</span><strong>{stats.feedback.average ? `${stats.feedback.average} / 5` : '-'}</strong></div>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Current risk distribution</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={riskData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.line} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="value" name="Students" radius={[6, 6, 0, 0]}>
                {riskData.map((d) => <Cell key={d.name} fill={RISK_COLORS[d.name]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>What drives risk ({model?.best_model || 'model'})</h3>
          {importance.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={importance} layout="vertical" margin={{ top: 0, right: 20, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.line} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={90} />
                <Tooltip />
                <Bar dataKey="value" name="Weight" radius={4}>
                  {importance.map((d) => <Cell key={d.name} fill={d.value > 0 ? C.high : C.low} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="muted">No model trained yet.</p>}
          <p className="muted small">Red pushes risk up, green pulls it down (standardised coefficients).</p>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Model comparison</h3>
          <button className="btn primary" onClick={retrain} disabled={training}>{training ? 'Training models...' : 'Retrain models'}</button>
        </div>
        {model ? (
          <>
            <p className="muted small">Trained {fmtDate(model.trained_at)} on {model.dataset_rows} records ({Math.round(model.at_risk_rate * 100)}% at risk). Best model selected by ROC-AUC: <strong>{model.best_model}</strong>.</p>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={modelData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={C.line} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Accuracy" fill={C.chart3} radius={[4, 4, 0, 0]} />
                <Bar dataKey="F1" fill={C.primary} radius={[4, 4, 0, 0]} />
                <Bar dataKey="ROC-AUC" fill={C.chart2} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th><th>ROC-AUC</th><th>CV F1</th></tr></thead>
                <tbody>
                  {model.results.map((r) => (
                    <tr key={r.model} className={r.model === model.best_model ? 'best' : ''}>
                      <td><strong>{r.model}</strong>{r.model === model.best_model && <span className="badge low">Best</span>}</td>
                      <td>{r.accuracy}</td><td>{r.precision}</td><td>{r.recall}</td><td>{r.f1}</td><td>{r.roc_auc}</td><td>{r.cv_f1}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : <p className="muted">No model metrics found. Click Retrain models.</p>}
      </div>

      <div className="card">
        <h3>Add a user</h3>
        <p className="muted small">Create a student, advisor or admin account. New students can log in straight away and submit their semester record.</p>
        {userMsg && <div className={userMsg.ok ? 'notice' : 'alert'}>{userMsg.text}</div>}
        <form onSubmit={addUser}>
          <div className="form-grid">
            <label>Role
              <select value={newUser.role} onChange={setField('role')}>
                <option value="student">Student</option>
                <option value="advisor">Advisor</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label>Full name<input value={newUser.full_name} onChange={setField('full_name')} placeholder="e.g. John Kamau" required /></label>
            <label>Email<input type="email" value={newUser.email} onChange={setField('email')}
              placeholder={newUser.role === 'student' ? 'e.g. john.kamau@students.zetech.ac.ke' : 'e.g. j.kamau@zetech.ac.ke'} required /></label>
            <label>Password<input type="text" value={newUser.password} onChange={setField('password')} minLength={6} placeholder="At least 6 characters" required /></label>
            {newUser.role === 'student' && (
              <>
                <label>Registration number<input value={newUser.reg_no} onChange={setField('reg_no')} placeholder="e.g. BBIT-01-0200/2025" required /></label>
                <label>Programme
                  <select value={newUser.programme} onChange={setField('programme')}>{PROGRAMMES.map((p) => <option key={p}>{p}</option>)}</select>
                </label>
                <label>Year of study
                  <select value={newUser.year_of_study} onChange={setField('year_of_study')}>{[1, 2, 3, 4].map((y) => <option key={y}>{y}</option>)}</select>
                </label>
                <label>Academic advisor
                  <select value={newUser.advisor_id} onChange={setField('advisor_id')}>
                    <option value="">Auto-assign (fewest students)</option>
                    {advisors.map((a) => <option key={a.id} value={a.id}>{a.full_name} ({a.students} students)</option>)}
                  </select>
                </label>
              </>
            )}
          </div>
          <button className="btn primary" disabled={saving}>{saving ? 'Creating...' : `Create ${newUser.role} account`}</button>
        </form>
      </div>

      <div className="grid two">
        <div className="card">
          <h3>Users</h3>
          <div className="table-wrap tall">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th></tr></thead>
              <tbody>{users.map((u) => <tr key={u.id}><td>{u.full_name}</td><td className="small">{u.email}</td><td><span className="role">{u.role}</span></td></tr>)}</tbody>
            </table>
          </div>
        </div>
        <div className="card">
          <h3>Recent feedback ({stats.feedback.count})</h3>
          {stats.feedback.recent.length === 0 ? <p className="muted">No feedback yet.</p> : (
            <ul className="notes">
              {stats.feedback.recent.map((f, i) => (
                <li key={i}>
                  <span className="stars-static">{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</span>
                  {f.comment && <p>{f.comment}</p>}
                  <small>{f.full_name} ({f.role}) · {fmtDate(f.created_at)}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
