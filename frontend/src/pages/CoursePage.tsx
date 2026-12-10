import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getCourse } from '../api'
import type { Course, Lesson } from '../api'

export function CoursePage() {
  const { slug = '' } = useParams()
  const [data, setData] = useState<{ course: Course; lessons: Lesson[] } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getCourse(slug)
      .then((body) => {
        if (cancelled) return
        setData({ course: body.course, lessons: body.lessons })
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
  }, [slug])

  if (loading) return <p className="state">Загрузка…</p>
  if (error) {
    return (
      <p className="state state-error">
        {error === 'HTTP 404' ? 'Курс не найден' : `Ошибка загрузки: ${error}`} —{' '}
        <Link to="/">на главную</Link>
      </p>
    )
  }
  if (!data) return <p className="state state-error">Курс не найден</p>

  const { course, lessons } = data

  return (
    <article className="course-page">
      <p className="breadcrumbs">
        <Link to="/">← Все курсы</Link>
      </p>
      <h1>{course.title}</h1>
      <span className={`level level-${course.level}`}>
        {{ beginner: 'Начальный', intermediate: 'Средний', advanced: 'Продвинутый' }[course.level]}
      </span>
      {course.description && <p className="course-desc">{course.description}</p>}

      {lessons.length === 0 ? (
        <p className="state">В этом курсе пока нет опубликованных уроков</p>
      ) : (
        <ol className="lesson-list">
          {lessons.map((lesson) => (
            <li key={lesson.id}>
              <Link to={`/course/${course.slug}/lesson/${lesson.slug}`} className="lesson-link">
                <span className="lesson-pos">{lesson.position}</span>
                <span className="lesson-title">{lesson.title}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </article>
  )
}
