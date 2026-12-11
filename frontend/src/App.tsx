import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getCourses } from './api'
import type { Course } from './api'
import { currentUser } from './auth'
import { getMyProgress } from './progressApi'
import type { ProgressRef } from './progressApi'
import { fetchBannerSlot, registerBannerClick } from './bannerApi'
import type { Banner } from './bannerApi'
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
  const [resume, setResume] = useState<ProgressRef | null>(null)
  const [banner, setBanner] = useState<Banner | null>(null)
  const signedIn = currentUser() !== null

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
    fetchBannerSlot()
      .then((b) => {
        if (!cancelled) setBanner(b)
      })
      .catch(() => {
        // banners are optional on the landing page
      })
    if (!signedIn) return () => {
      cancelled = true
    }
    getMyProgress()
      .then((list) => {
        if (cancelled) return
        const first = list.find((r) => r.status === 'in_progress') ?? null
        setResume(first)
      })
      .catch(() => {
        // progress is optional for the landing page
      })
    return () => {
      cancelled = true
    }
  }, [signedIn])

  return (
    <>
      <header className="site-header">
        <h1>Школа шахмат</h1>
        <p>Бесплатные курсы: от первых ходов до продвинутой тактики</p>
      </header>

      <main className="site-main">
        {resume && (
          <div className="resume-banner">
            <span>
              Продолжить: <strong>{resume.lesson_title}</strong>
              <span className="resume-course"> — курс «{resume.course_title}»</span>
            </span>
            <Link
              to={`/course/${resume.course_slug}/lesson/${resume.lesson_slug}`}
              className="admin-button"
            >
              Продолжить урок
            </Link>
          </div>
        )}
        {banner && (
          <a
            href={banner.target_url}
            target="_blank"
            rel="noopener noreferrer"
            className="ad-banner"
            onClick={() => void registerBannerClick(banner.id)}
          >
            <img src={banner.image_url} alt={banner.title} />
            <span className="ad-banner-label">Реклама</span>
          </a>
        )}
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
