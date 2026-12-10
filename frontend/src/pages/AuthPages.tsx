import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { login, register, currentUser } from '../auth'
import type { AuthUser } from '../auth'
import { getMyProgress } from '../progressApi'
import type { ProgressRef } from '../progressApi'

const allowedRoles = new Set(['admin', 'teacher', 'student'])

interface AuthFormProps {
  mode: 'login' | 'register'
}

export function AuthPage({ mode }: AuthFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const existing = currentUser()
    if (existing && allowedRoles.has(existing.role)) {
      navigate('/profile', { replace: true })
    }
  }, [navigate])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const user: AuthUser =
        mode === 'login' ? await login(email, password) : await register(email, password)
      if (user.role === 'admin' || user.role === 'teacher') {
        navigate('/admin', { replace: true })
      } else {
        navigate('/profile', { replace: true })
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Неизвестная ошибка')
      setSubmitting(false)
    }
  }

  const isRegister = mode === 'register'

  return (
    <div className="admin-login">
      <h1>{isRegister ? 'Регистрация' : 'Вход'}</h1>
      <p className="auth-sub">
        {isRegister
          ? 'Аккаунт нужен, чтобы сохранять прогресс по урокам.'
          : 'Войдите, чтобы продолжить обучение с места остановки.'}
      </p>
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
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
        </label>
        {error && <p className="state state-error">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Отправка…' : isRegister ? 'Зарегистрироваться' : 'Войти'}
        </button>
      </form>
      <p className="admin-hint">
        {isRegister ? (
          <>
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </>
        ) : (
          <>
            Нет аккаунта? <Link to="/register">Регистрация</Link>
          </>
        )}{' '}
        <Link to="/">← На сайт</Link>
      </p>
    </div>
  )
}

export function LoginPage() {
  return <AuthPage mode="login" />
}

export function RegisterPage() {
  return <AuthPage mode="register" />
}

export function ProfilePage() {
  const [user] = useState(currentUser())
  const [refs, setRefs] = useState<ProgressRef[] | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    getMyProgress()
      .then((list) => {
        if (!cancelled) setRefs(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'unknown error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user])

  if (!user) return <Navigate to="/login" replace />
  if (loading) return <p className="state">Загрузка…</p>
  if (error) return <p className="state state-error">Ошибка загрузки: {error}</p>

  const completed = refs?.filter((r) => r.status === 'completed').length ?? 0
  const inProgress = refs?.filter((r) => r.status === 'in_progress').length ?? 0

  return (
    <div className="profile">
      <header className="admin-header">
        <span className="admin-brand">Личный кабинет</span>
        <span className="admin-user">
          {user.email} ({user.role})
        </span>
      </header>
      <div className="profile-stats">
        <span>
          Пройдено уроков: <strong>{completed}</strong>
        </span>
        <span>
          В процессе: <strong>{inProgress}</strong>
        </span>
        {(user.role === 'admin' || user.role === 'teacher') && (
          <Link to="/admin" className="admin-button">
            Админка
          </Link>
        )}
      </div>
      <h2>История просмотра</h2>
      {!refs || refs.length === 0 ? (
        <p className="state">
          Пока нет просмотренных уроков. <Link to="/">Выбрать курс</Link>
        </p>
      ) : (
        <ul className="admin-lesson-list">
          {refs.map((ref) => (
            <li key={ref.lesson_id}>
              <Link
                to={`/course/${ref.course_slug}/lesson/${ref.lesson_slug}`}
                className="lesson-link"
              >
                <span className="lesson-title">
                  {ref.lesson_title}
                  <span className="profile-course"> — курс «{ref.course_title}»</span>
                </span>
                <span className={`badge ${ref.status === 'completed' ? 'badge-live' : 'badge-draft'}`}>
                  {ref.status === 'completed' ? 'Пройден' : 'Смотрю'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
