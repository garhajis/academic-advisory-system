import { useEffect, useState } from 'react'
import { api } from '../api'
import StudentReport from '../components/StudentReport'

const EMPTY = { semester: '', attendance_rate: '', cat_avg: '', assignment_avg: '', prev_gpa: '', study_hours: '', units_failed: '0' }
const FIELDS = [
  ['attendance_rate', 'Class attendance (%)', 0, 100, 0.1],
  ['cat_avg', 'CAT average (%)', 0, 100, 0.1],
  ['assignment_avg', 'Assignment average (%)', 0, 100, 0.1],
  ['prev_gpa', 'Previous semester GPA (0-4)', 0, 4, 0.01],
  ['study_hours', 'Independent study (hrs/week)', 0, 80, 0.5],
  ['units_failed', 'Failed / retake units', 0, 20, 1],
]

export default function StudentDashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [fb, setFb] = useState({ rating: 0, comment: '', sent: false })

  const load = () => api('/student/dashboard').then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [])

  const submit = async (e) => {
    e.preventDefault()
    setFormError(''); setBusy(true)
    try {
      await api('/student/records', { method: 'POST', body: form })
      setForm(EMPTY); setShowForm(false)
      await load()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }

  const sendFeedback = async () => {
    try {
      await api('/feedback', { method: 'POST', body: { rating: fb.rating, comment: fb.comment } })
      setFb({ ...fb, sent: true })
    } catch (err) { alert(err.message) }
  }

  if (error) return <div className="alert">{error}</div>
  if (!data) return <div className="loading">Loading your dashboard...</div>
  const s = data.student

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Hello, {s.full_name.split(' ')[0]}</h1>
          <p className="muted">{s.reg_no} · {s.programme} · Year {s.year_of_study} · Advisor: {s.advisor_name || 'Not assigned'}</p>
        </div>
        <button className="btn primary" onClick={() => setShowForm(!showForm)}>{showForm ? 'Cancel' : '+ New semester record'}</button>
      </div>

      {showForm && (
        <form className="card" onSubmit={submit}>
          <h3>Submit semester record</h3>
          <p className="muted small">Enter your current academic indicators. The system will assess your risk and give recommendations instantly.</p>
          {formError && <div className="alert">{formError}</div>}
          <div className="form-grid">
            <label>Semester<input value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} placeholder="e.g. Sep-Dec 2026" required /></label>
            {FIELDS.map(([k, label, min, max, step]) => (
              <label key={k}>{label}
                <input type="number" min={min} max={max} step={step} value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })} required />
              </label>
            ))}
          </div>
          <button className="btn primary" disabled={busy}>{busy ? 'Analysing...' : 'Get my assessment'}</button>
        </form>
      )}

      <StudentReport data={data} />

      <div className="card">
        <h3>Rate the advisory system</h3>
        {fb.sent ? <p className="muted">Thanks for your feedback!</p> : (
          <div className="feedback">
            <div className="stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" className={n <= fb.rating ? 'on' : ''} onClick={() => setFb({ ...fb, rating: n })} aria-label={`${n} stars`}>★</button>
              ))}
            </div>
            <input placeholder="Any comments? (optional)" value={fb.comment} onChange={(e) => setFb({ ...fb, comment: e.target.value })} />
            <button className="btn" disabled={!fb.rating} onClick={sendFeedback}>Send</button>
          </div>
        )}
      </div>
    </div>
  )
}
