import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchTracks } from '../tracksApi'
import type { Track } from '../tracksApi'

const levelLabels: Record<string, string> = {
  beginner: 'Начальный',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

export function TracksPage() {
  const [tracks, setTracks] = useState<Track[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchTracks()
      .then((list) => {
        if (!cancelled) setTracks(list)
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
  }, [])

  return (
    <section className="profile">
      <h1>Программа подготовки</h1>
      <p className="auth-sub">
        Путь от новичка до кандидата в мастера: выберите раздел и двигайтесь по темам по порядку.
      </p>
      {error && <p className="state state-error">{error}</p>}
      {loading ? (
        <p className="state">Загрузка…</p>
      ) : tracks.length === 0 ? (
        <p className="state">Разделы пока не добавлены</p>
      ) : (
        <ol className="track-list">
          {tracks.map((t) => (
            <li key={t.id}>
              <Link to={`/tracks/${t.slug}`} className="course-card track-card">
                <span className={`level level-${t.level}`}>{levelLabels[t.level] ?? t.level}</span>
                <h2>{t.title}</h2>
                {t.description && <p>{t.description}</p>}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
