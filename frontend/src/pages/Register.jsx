import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import PasswordInput from '../components/PasswordInput'

const PROGRAMMES = [
  'Bachelor of Business Information Technology',
  'BSc Computer Science',
  'BSc Information Technology',
  'Diploma in Information Technology',
  'Diploma in Business Management',
]

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', reg_no: '', programme: PROGRAMMES[0], year_of_study: 1 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try { await register(form); navigate('/student') }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="auth-page">
      <div className="auth-side">
        <span className="brand-mark big">A</span>
        <h1>Create your student account</h1>
        <p>Your data is used only to provide academic guidance, in line with the Kenya Data Protection Act, 2019.</p>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <h2>Register</h2>
        {error && <div className="alert">{error}</div>}
        <label>Full name<input value={form.full_name} onChange={set('full_name')} required /></label>
        <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
        <label>Registration number<input value={form.reg_no} onChange={set('reg_no')} placeholder="e.g. BBIT-01-0000/2025" required /></label>
        <div className="row">
          <label className="grow">Programme
            <select value={form.programme} onChange={set('programme')}>{PROGRAMMES.map((p) => <option key={p}>{p}</option>)}</select>
          </label>
          <label>Year
            <select value={form.year_of_study} onChange={set('year_of_study')}>{[1, 2, 3, 4].map((y) => <option key={y}>{y}</option>)}</select>
          </label>
        </div>
        <label>Password<PasswordInput value={form.password} onChange={set('password')} minLength={6} required /></label>
        <button className="btn primary full" disabled={busy}>{busy ? 'Creating account...' : 'Create account'}</button>
        <p className="muted small center">Already registered? <Link to="/login">Sign in</Link></p>
      </form>
    </div>
  )
}
