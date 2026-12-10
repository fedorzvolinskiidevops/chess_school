import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { currentUser } from '../auth'
import { fetchSlots, createSlot, deleteSlot, confirmBooking, cancelBooking } from '../bookingApi'
import type { Slot } from '../bookingApi'

function fmt(value: string): string {
  return new Date(value).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function defaultSlotRange(): [string, string] {
  const start = new Date()
  start.setHours(start.getHours() + 24, 0, 0, 0)
  const end = new Date(start)
  end.setHours(end.getHours() + 1)
  return [toLocalInput(start), toLocalInput(end)]
}

export function AdminSlotsPage() {
  const [user] = useState(currentUser())
  const [slots, setSlots] = useState<Slot[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [startInput, setStartInput] = useState(() => defaultSlotRange()[0])
  const [endInput, setEndInput] = useState(() => defaultSlotRange()[1])

  const reload = useCallback(() => {
    fetchSlots(false)
      .then((list) => {
        setSlots(list.filter((s) => s.teacher_id === user?.id))
        setError('')
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'unknown error')
      })
      .finally(() => setLoading(false))
  }, [user])

  useEffect(() => {
    reload()
  }, [reload])

  if (!user || !(user.role === 'teacher' || user.role === 'admin')) {
    return <Navigate to="/admin/login" replace />
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await createSlot(new Date(startInput).toISOString(), new Date(endInput).toISOString())
      reload()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось создать слот')
    }
  }

  async function handleDelete(slot: Slot) {
    try {
      await deleteSlot(slot.id)
      reload()
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось удалить слот')
    }
  }

  return (
    <section className="admin-main">
      <p className="breadcrumbs">
        <Link to="/admin">← Админка</Link>
      </p>
      <h1>Мои слоты</h1>
      {error && <p className="state state-error">{error}</p>}
      {loading ? (
        <p className="state">Загрузка…</p>
      ) : slots.length === 0 ? (
        <p className="state">Слотов пока нет</p>
      ) : (
        <ul className="admin-lesson-list">
          {slots.map((slot) => (
            <li key={slot.id}>
              <div className="admin-lesson-row slot-row">
                <span>
                  {fmt(slot.starts_at)} — {fmt(slot.ends_at)}
                  {slot.status && (
                    <span className={`badge ${slot.status === 'confirmed' ? 'badge-live' : 'badge-draft'}`}>
                      {slot.status === 'confirmed' ? 'подтверждено' : 'запись'}
                    </span>
                  )}
                </span>
                {slot.booking_id ? (
                  <SlotBookingActions bookingId={slot.booking_id} onChange={reload} />
                ) : (
                  <button
                    type="button"
                    className="admin-link admin-link-danger"
                    onClick={() => void handleDelete(slot)}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2>Новый слот</h2>
      <form onSubmit={(e) => void handleCreate(e)} className="admin-form admin-card">
        <label>
          Начало
          <input
            type="datetime-local"
            value={startInput}
            onChange={(e) => setStartInput(e.target.value)}
            required
          />
        </label>
        <label>
          Конец
          <input type="datetime-local" value={endInput} onChange={(e) => setEndInput(e.target.value)} required />
        </label>
        <div className="admin-actions">
          <button type="submit">Создать слот</button>
        </div>
      </form>
    </section>
  )
}

function SlotBookingActions({ bookingId, onChange }: { bookingId: string; onChange: () => void }) {
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    try {
      await action()
      onChange()
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Ошибка')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="admin-lesson-actions">
      <button type="button" className="admin-link" disabled={busy} onClick={() => void run(() => confirmBooking(bookingId))}>
        Подтвердить
      </button>
      <button
        type="button"
        className="admin-link admin-link-danger"
        disabled={busy}
        onClick={() => void run(() => cancelBooking(bookingId))}
      >
        Отменить
      </button>
    </span>
  )
}
