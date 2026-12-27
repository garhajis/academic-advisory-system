import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import StudentReport from '../components/StudentReport'

export default function AdvisorStudent() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => api(`/advisor/students/${id}`).then(setData).catch((e) => setError(e.message))
  useEffect(() => { load() }, [id])

  const addNote = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await api(`/advisor/students/${id}/notes`, { method: 'POST', body: { note } }); setNote(''); await load() }
    catch (err) { alert(err.message) } finally { setBusy(false) }
  }

  if (error) return <div className="alert">{error}</div>
  if (!data) return <div className="loading">Loading student...</div>
  const s = data.student

  return (
    <div className="stack">
      <Link to="/advisor" className="back">← Back to students</Link>
      <div className="page-head">
        <div>
          <h1>{s.full_name}</h1>
          <p className="muted">{s.reg_no} · {s.programme} · Year {s.year_of_study} · {s.email}</p>
        </div>
      </div>

      <form className="card" onSubmit={addNote}>
        <h3>Add a follow-up note</h3>
        <p className="muted small">The student will see this note on their dashboard.</p>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Met on Monday, agreed to attend remedial classes for BCE 412..." required />
        <button className="btn primary" disabled={busy}>{busy ? 'Saving...' : 'Save note'}</button>
      </form>

      <StudentReport data={data} />
    </div>
  )
}
