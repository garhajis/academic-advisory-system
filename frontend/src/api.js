// Small wrapper around fetch that adds the login token and handles errors
export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem('token')
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  let data = null
  try { data = await res.json() } catch { /* empty response */ }
  if (res.status === 401 && token) {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    window.location.href = '/login'
  }
  if (!res.ok) throw new Error(data?.error || 'Something went wrong. Is the backend running?')
  return data
}

export const pct = (p) => `${Math.round(p * 100)}%`
export const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'

// Chart colours (plain hex so SVG charts render reliably in every browser)
export const C = {
  primary: '#1f4fd1', high: '#d6453d', medium: '#e09a1a', low: '#1f9d6b',
  muted: '#9aa3b2', line: '#e6e9ef', chart2: '#7c4dd8', chart3: '#9fb4e8',
}
