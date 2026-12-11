import { useEffect, useState } from 'react'
import { Outlet, Link, Navigate, useNavigate } from 'react-router-dom'
import { clearSession, currentUser, logout, login, sessionExpiredEvent } from '../auth'
import type { AuthUser } from '../auth'

const allowedRoles = new Set(['admin', 'teacher'])

export function AdminLayout() {
  const [user, setUser] = useState<AuthUser | null>(currentUser())

  useEffect(() => {
    const onExpired = () => setUser(null)
    window.addEventListener(sessionExpiredEvent, onExpired)
    return () => window.removeEventListener(sessionExpiredEvent, onExpired)
  }, [])

  if (!user || !allowedRoles.has(user.role)) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <div className="admin">
      <header className="admin-header">
        <span className="admin-brand">
          Админка <Link to="/">школы шахмат</Link>
        </span>
        <span className="admin-user">
          {user.email} ({user.role}){' '}
          <button
            type="button"
            className="admin-link"
            onClick={() => {
              void logout().then(() => setUser(null))
            }}
          >
            Выйти
          </button>
        </span>
      </header>
      <nav className="admin-nav">
        <Link to="/admin">Курсы</Link>
        <Link to="/admin/slots">Слоты</Link>
        <Link to="/admin/puzzles">Задачник</Link>
        {user.role === 'admin' && <Link to="/admin/banners">Баннеры</Link>}
      </nav>
      <Outlet />
    </div>
  )
}

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const existing = currentUser()
    if (existing && allowedRoles.has(existing.role)) {
      clearSession()
    }
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/admin', { replace: true })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка')
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-login">
      <h1>Вход в админку</h1>
      <form onSubmit={(e) => void handleSubmit(e)} className="admin-form">
        <label>
          Email
          <input
            type="email"
            value={email}
            required
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
          />
        </label>
        <label>
          Пароль
          <input
            type="password"
            value={password}
            required
            minLength={8}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        {error && <p className="state state-error">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Вход…' : 'Войти'}
        </button>
      </form>
      <p className="admin-hint">
        Нужен доступ admin или teacher. <Link to="/">← На сайт</Link>
      </p>
    </div>
  )
}
