import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { login, register, currentUser } from '../auth'
import type { AuthUser } from '../auth'
import { getMyProgress } from '../progressApi'
import type { ProgressRef } from '../progressApi'
import { fetchMyBookings, cancelBooking } from '../bookingApi'
import type { BookingDetails } from '../bookingApi'
import { fetchPuzzleStats } from '../puzzleApi'
import type { PuzzleStats } from '../puzzleApi'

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
  const [bookings, setBookings] = useState<BookingDetails[]>([])
  const [puzzleStats, setPuzzleStats] = useState<PuzzleStats | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    Promise.all([
      getMyProgress(),
      fetchMyBookings().catch(() => [] as BookingDetails[]),
      fetchPuzzleStats().catch(() => null),
    ])
      .then(([progressList, bookingList, stats]) => {
        if (cancelled) return
        setRefs(progressList)
        setBookings(bookingList)
        setPuzzleStats(stats)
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

  async function handleCancelBooking(booking: BookingDetails) {
    try {
      await cancelBooking(booking.id)
      setBookings((list) => list.map((b) => (b.id === booking.id ? { ...b, status: 'cancelled' } : b)))
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось отменить')
    }
  }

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
        {puzzleStats && (
          <>
            <span>
              Задач решено: <strong>{puzzleStats.solved_puzzles}</strong>
            </span>
            <span>
              Попыток: <strong>{puzzleStats.attempts_total}</strong>
            </span>
          </>
        )}
        {(user.role === 'admin' || user.role === 'teacher') && (
          <Link to="/admin" className="admin-button">
            Админка
          </Link>
        )}
        {(user.role === 'admin' || user.role === 'teacher') && (
          <Link to="/admin/slots" className="admin-button">
            Мои слоты
          </Link>
        )}
        {user.role === 'student' && (
          <Link to="/booking" className="admin-button">
            Записаться на занятие
          </Link>
        )}
      </div>
      <h2>Мои занятия</h2>
      {bookings.length === 0 ? (
        <p className="state">
          Занятий нет. {user.role === 'student' && <Link to="/booking">Выбрать время</Link>}
        </p>
      ) : (
        <ul className="admin-lesson-list">
          {bookings.map((b) => (
            <li key={b.id}>
              <div className="admin-lesson-row slot-row">
                <span>
                  {new Date(b.starts_at).toLocaleString('ru-RU', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {' — '}
                  {new Date(b.ends_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                  <span className="profile-course"> — учитель {b.teacher_email}</span>
                </span>
                <span className="admin-lesson-actions">
                  <span className={`badge ${b.status === 'confirmed' ? 'badge-live' : b.status === 'cancelled' ? '' : 'badge-draft'}`}>
                    {b.status === 'confirmed' ? 'Подтверждено' : b.status === 'pending' ? 'Ожидает' : 'Отменено'}
                  </span>
                  {b.status === 'pending' && (
                    <button
                      type="button"
                      className="admin-link admin-link-danger"
                      onClick={() => void handleCancelBooking(b)}
                    >
                      Отменить
                    </button>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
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
