import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth, homeFor } from '../auth'
import PasswordInput from '../components/PasswordInput'

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      const user = await login(email, password)
      navigate(homeFor(user.role))
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="auth-page">
      <div className="auth-side">
        <span className="brand-mark big">A</span>
        <h1>AI-Powered Student Academic Advisory System</h1>
        <p>Early identification of at-risk students using machine learning, with personalised recommendations and advisor follow-up.</p>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <h2>Sign in</h2>
        {error && <div className="alert">{error}</div>}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <button className="btn primary full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
        <p className="muted small center">New student? <Link to="/register">Create an account</Link></p>
      </form>
    </div>
  )
}
