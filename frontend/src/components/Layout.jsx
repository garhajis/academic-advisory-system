import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const links = {
    student: [['/student', 'My Dashboard']],
    advisor: [['/advisor', 'My Students']],
    admin: [['/admin', 'Overview'], ['/advisor', 'All Students']],
  }[user.role]

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">A</span>
          <div>
            <strong>Academic Advisory</strong>
            <small>AI-powered student support</small>
          </div>
        </div>
        <nav>
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
          ))}
        </nav>
        <div className="userbox">
          <div className="who">
            <span>{user.full_name}</span>
            <small className="role">{user.role}</small>
          </div>
          <button className="btn ghost" onClick={() => { logout(); navigate('/login') }}>Log out</button>
        </div>
      </header>
      <main className="content">{children}</main>
    </div>
  )
}
