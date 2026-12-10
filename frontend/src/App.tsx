import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCourses } from './api'
import type { Course } from './api'
import './App.css'

const levelLabels: Record<Course['level'], string> = {
  beginner: 'Начальный',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

function App() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    getCourses()
      .then((list) => {
        if (!cancelled) setCourses(list)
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
    <>
      <header className="site-header">
        <h1>Школа шахмат</h1>
        <p>Бесплатные курсы: от первых ходов до продвинутой тактики</p>
      </header>

      <main className="site-main">
        {loading && <p className="state">Загрузка…</p>}
        {error && <p className="state state-error">Ошибка загрузки: {error}</p>}
        {!loading && !error && courses.length === 0 && (
          <p className="state">Пока нет опубликованных курсов</p>
        )}
        {!loading && !error && courses.length > 0 && (
          <ul className="course-list">
            {courses.map((course) => (
              <li key={course.id} className="course-card">
                <h2>
                  <Link to={`/course/${course.slug}`}>{course.title}</Link>
                </h2>
                <span className={`level level-${course.level}`}>
                  {levelLabels[course.level]}
                </span>
                {course.description && <p>{course.description}</p>}
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}

export default App
