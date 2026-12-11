import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchTrack } from '../tracksApi'
import type { Track, TrackCourse } from '../tracksApi'

const levelLabels: Record<string, string> = {
  beginner: 'Начальный',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

export function TrackPage() {
  const { slug } = useParams()
  const [track, setTrack] = useState<Track | null>(null)
  const [courses, setCourses] = useState<TrackCourse[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    fetchTrack(slug)
      .then(({ track, courses }) => {
        if (cancelled) return
        setTrack(track)
        setCourses(courses)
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
  }, [slug])

  if (loading) return <p className="state">Загрузка…</p>

  if (error || !track) {
    return (
      <section className="profile">
        <p className="state state-error">{error || 'Раздел не найден'}</p>
        <p className="breadcrumbs">
          <Link to="/tracks">← Программа подготовки</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="profile">
      <p className="breadcrumbs">
        <Link to="/tracks">← Программа подготовки</Link>
      </p>
      <h1>{track.title}</h1>
      {track.description && <p className="auth-sub">{track.description}</p>}

      <h2>Темы подготовки</h2>
      {courses.length === 0 ? (
        <p className="state">В этом разделе пока нет тем</p>
      ) : (
        <ul className="lesson-list">
          {courses.map((c) => (
            <li key={c.id}>
              <Link to={`/course/${c.slug}`} className="lesson-link">
                <span className="lesson-pos">{levelLabels[c.level]?.[0] ?? '•'}</span>
                <span>
                  <strong>{c.title}</strong>
                  {c.description && <span className="track-course-desc"> — {c.description}</span>}
                  <span className="track-course-meta"> · уроков: {c.lesson_count}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
