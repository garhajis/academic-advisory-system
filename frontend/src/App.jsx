import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth, homeFor } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import StudentDashboard from './pages/StudentDashboard'
import AdvisorDashboard from './pages/AdvisorDashboard'
import AdvisorStudent from './pages/AdvisorStudent'
import AdminDashboard from './pages/AdminDashboard'

function Protected({ roles, children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />
  return <Layout>{children}</Layout>
}

export default function App() {
  const { user } = useAuth()
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={homeFor(user.role)} /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to={homeFor(user.role)} /> : <Register />} />
      <Route path="/student" element={<Protected roles={['student']}><StudentDashboard /></Protected>} />
      <Route path="/advisor" element={<Protected roles={['advisor', 'admin']}><AdvisorDashboard /></Protected>} />
      <Route path="/advisor/students/:id" element={<Protected roles={['advisor', 'admin']}><AdvisorStudent /></Protected>} />
      <Route path="/admin" element={<Protected roles={['admin']}><AdminDashboard /></Protected>} />
      <Route path="*" element={<Navigate to={user ? homeFor(user.role) : '/login'} replace />} />
    </Routes>
  )
}
