import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getLesson } from '../api'
import type { Course, Lesson } from '../api'
import { currentUser } from '../auth'
import { getProgress, putProgress } from '../progressApi'
import type { ProgressStatus } from '../progressApi'

const heartbeatMs = 15000

export function LessonPage() {
  const { slug: courseSlug = '', lessonSlug = '' } = useParams()
  const [data, setData] = useState<{ course: Course; lesson: Lesson } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const user = currentUser()
  const positionRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const [status, setStatus] = useState<ProgressStatus | null>(null)
  const [savedAt, setSavedAt] = useState('')

  useEffect(() => {
    let cancelled = false
    getLesson(courseSlug, lessonSlug)
      .then((body) => {
        if (cancelled) return
        setData({ course: body.course, lesson: body.lesson })
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'unknown error')
        setLoading(false)
      })
    return () => {
      cancelled = true
      setData(null)
      setError('')
      setLoading(true)
    }
  }, [courseSlug, lessonSlug])

  const save = useCallback(
    (nextStatus: ProgressStatus) => {
      const lesson = data?.lesson
      if (!lesson || !currentUser()) return Promise.resolve()
      return putProgress(lesson.id, nextStatus, positionRef.current)
        .then((rec) => {
          setStatus(rec.status)
          setSavedAt(new Date().toLocaleTimeString())
        })
        .catch(() => setSavedAt(''))
    },
    [data],
  )

  useEffect(() => {
    if (!data || !user) return
    let cancelled = false
    getProgress(data.lesson.id)
      .then((rec) => {
        if (cancelled) return
        if (rec) {
          positionRef.current = rec.player_position
          setStatus(rec.status)
        }
      })
      .catch(() => {
        // no saved progress yet
      })

    timerRef.current = window.setInterval(() => {
      void save(status ?? 'in_progress')
    }, heartbeatMs)

    return () => {
      cancelled = true
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current)
        timerRef.current = null
      }
      setStatus(null)
      setSavedAt('')
    }
  }, [data, user, save, status])

  useEffect(() => {
    if (!user) return
    function onMessage(event: MessageEvent) {
      if (typeof event.origin === 'string' && !event.origin.endsWith('rutube.ru')) return
      const payload = event.data as { type?: string; value?: number } | string
      if (!payload || typeof payload !== 'object') return
      if (payload.type === 'player:timeupdate' && typeof payload.value === 'number') {
        positionRef.current = Math.round(payload.value)
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [user])

  if (loading) return <p className="state">Загрузка…</p>
  if (error) {
    return (
      <p className="state state-error">
        {error === 'HTTP 404' ? 'Урок не найден' : `Ошибка загрузки: ${error}`} —{' '}
        <Link to={`/course/${courseSlug}`}>к списку уроков</Link>
      </p>
    )
  }
  if (!data) return <p className="state state-error">Урок не найден</p>

  const { course, lesson } = data

  return (
    <article className="lesson-page">
      <p className="breadcrumbs">
        <Link to="/">Все курсы</Link> / <Link to={`/course/${course.slug}`}>{course.title}</Link>
      </p>
      <h1>{lesson.title}</h1>
      {lesson.description && <p className="lesson-desc">{lesson.description}</p>}

      {lesson.rutube_video_id ? (
        <div className="video-frame">
          <iframe
            src={`https://rutube.ru/play/embed/${lesson.rutube_video_id}/`}
            title={lesson.title}
            allow="autoplay; fullscreen; picture-in-picture; clipboard-write"
            allowFullScreen
          />
        </div>
      ) : (
        <p className="state">Видео к этому уроку ещё не добавлено</p>
      )}

      {user && (
        <div className="lesson-progress">
          <button
            type="button"
            className="admin-button"
            onClick={() => {
              const next = status === 'completed' ? 'in_progress' : 'completed'
              void save(next)
            }}
          >
            {status === 'completed' ? 'Снять отметку «Пройден»' : 'Отметить «Пройден»'}
          </button>
          {status && <span className="lesson-progress-state">{stateLabel(status, savedAt)}</span>}
        </div>
      )}
    </article>
  )
}

function stateLabel(status: ProgressStatus, savedAt: string): string {
  if (status === 'completed') return 'Урок пройден'
  return savedAt ? `Прогресс сохранён в ${savedAt}` : 'Прогресс сохраняется автоматически'
}
