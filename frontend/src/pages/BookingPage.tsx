import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchSlots, bookSlot } from '../bookingApi'
import type { Slot } from '../bookingApi'

function fmt(value: string): string {
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function BookingPage() {
  const [slots, setSlots] = useState<Slot[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [signedIn] = useState(() => localStorage.getItem('cs_user') !== null)

  const reload = useCallback(() => {
    fetchSlots(true)
      .then((list) => {
        setSlots(list)
        setError('')
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'unknown error')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  async function handleBook(slot: Slot) {
    setNotice('')
    try {
      await bookSlot(slot.id)
      setNotice('Занятие забронировано — ждите подтверждения учителя')
      reload()
    } catch (err: unknown) {
      setNotice(err instanceof Error ? err.message : 'Не удалось забронировать')
    }
  }

  if (loading) return <p className="state">Загрузка…</p>
  if (error) return <p className="state state-error">Ошибка загрузки: {error}</p>

  return (
    <div className="profile">
      <header className="admin-header">
        <span className="admin-brand">Запись на занятие</span>
      </header>
      {!signedIn && (
        <p className="state state-error">
          Чтобы записаться, нужно войти: <Link to="/login">вход</Link> или{' '}
          <Link to="/register">регистрация</Link>
        </p>
      )}
      {notice && <p className="state">{notice}</p>}
      <h2>Свободные слоты</h2>
      {slots.length === 0 ? (
        <p className="state">Свободных слотов пока нет — загляните позже</p>
      ) : (
        <ul className="admin-lesson-list">
          {slots.map((slot) => (
            <li key={slot.id}>
              <div className="admin-lesson-row slot-row">
                <span>
                  {fmt(slot.starts_at)} — {fmt(slot.ends_at)}
                </span>
                {signedIn ? (
                  <button type="button" className="admin-button" onClick={() => void handleBook(slot)}>
                    Записаться
                  </button>
                ) : (
                  <span className="profile-course">вход для записи</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
