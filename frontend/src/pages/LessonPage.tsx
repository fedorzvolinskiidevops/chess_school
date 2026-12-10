import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getLesson } from '../api'
import type { Course, Lesson } from '../api'

export function LessonPage() {
  const { slug: courseSlug = '', lessonSlug = '' } = useParams()
  const [data, setData] = useState<{ course: Course; lesson: Lesson } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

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
    </article>
  )
}
