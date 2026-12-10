import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAdminCourses, deleteCourse } from '../adminApi'
import type { Course } from '../api'

const levelLabels: Record<Course['level'], string> = {
  beginner: 'Начальный',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

export function AdminCoursesPage() {
  const [courses, setCourses] = useState<Course[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchAdminCourses()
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

  async function handleDelete(course: Course) {
    if (!window.confirm(`Удалить курс «${course.title}» со всеми уроками?`)) return
    try {
      await deleteCourse(course.id)
      setCourses((list) => list.filter((c) => c.id !== course.id))
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось удалить курс')
    }
  }

  if (loading) return <p className="state">Загрузка…</p>
  if (error) return <p className="state state-error">Ошибка загрузки: {error}</p>

  return (
    <section className="admin-main">
      <div className="admin-toolbar">
        <h1>Курсы</h1>
        <Link to="/admin/courses/new" className="admin-button">
          + Новый курс
        </Link>
      </div>
      {courses.length === 0 ? (
        <p className="state">Курсов пока нет</p>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Название</th>
              <th>Slug</th>
              <th>Уровень</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {courses.map((course) => (
              <tr key={course.id}>
                <td>
                  <Link to={`/admin/courses/${course.slug}`}>{course.title}</Link>
                </td>
                <td>{course.slug}</td>
                <td>{levelLabels[course.level]}</td>
                <td>
                  <span className={`badge ${course.is_published ? 'badge-live' : 'badge-draft'}`}>
                    {course.is_published ? 'Опубликован' : 'Черновик'}
                  </span>
                </td>
                <td>
                  <button type="button" className="admin-link admin-link-danger" onClick={() => void handleDelete(course)}>
                    Удалить
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  )
}
