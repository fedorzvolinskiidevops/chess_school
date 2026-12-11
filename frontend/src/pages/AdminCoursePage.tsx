import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchAdminCourse, createCourse, updateCourse, createLesson, updateLesson, deleteLesson } from '../adminApi'
import type { CourseInput, LessonInput } from '../adminApi'
import { fetchTracks } from '../tracksApi'
import type { Track } from '../tracksApi'
import type { CourseLevel, Lesson } from '../api'

const levels: CourseLevel[] = ['beginner', 'intermediate', 'advanced']
const levelLabels: Record<CourseLevel, string> = {
  beginner: 'Начальный',
  intermediate: 'Средний',
  advanced: 'Продвинутый',
}

interface CourseFormState {
  slug: string
  title: string
  description: string
  level: CourseLevel
  track_id: string
  is_published: boolean
}

const emptyCourse: CourseFormState = {
  slug: '',
  title: '',
  description: '',
  level: 'beginner',
  track_id: '',
  is_published: false,
}

function nextPosition(lessons: Lesson[]): number {
  return lessons.reduce((max, l) => Math.max(max, l.position), 0) + 1
}

export function AdminCoursePage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const isNew = slug === 'new'

  const [courseId, setCourseId] = useState('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [form, setForm] = useState<CourseFormState>(emptyCourse)
  const [loading, setLoading] = useState(!isNew)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [tracks, setTracks] = useState<Track[]>([])

  useEffect(() => {
    fetchTracks()
      .then(setTracks)
      .catch(() => {
        // tracks are optional in the course form
      })
  }, [])

  useEffect(() => {
    if (isNew) return
    let cancelled = false
    fetchAdminCourse(slug)
      .then((body) => {
        if (cancelled) return
        setCourseId(body.course.id)
        setLessons(body.lessons)
        setForm({
          slug: body.course.slug,
          title: body.course.title,
          description: body.course.description,
          level: body.course.level,
          track_id: body.course.track_id ?? '',
          is_published: body.course.is_published,
        })
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : 'unknown error')
        setLoading(false)
      })
    return () => {
      cancelled = true
      setLoading(true)
    }
  }, [slug, isNew])

  async function handleSaveCourse(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSaving(true)
    setSaved(false)
    const input: CourseInput = {
      slug: form.slug,
      title: form.title,
      description: form.description,
      level: form.level,
      track_id: form.track_id || undefined,
      is_published: form.is_published,
    }
    try {
      if (isNew) {
        const created = await createCourse(input)
        navigate(`/admin/courses/${created.slug}`, { replace: true })
        return
      }
      await updateCourse(courseId, input)
      if (input.slug !== slug) {
        navigate(`/admin/courses/${input.slug}`, { replace: true })
        return
      }
      setSaved(true)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить')
    } finally {
      setSaving(false)
    }
  }

  async function handleCreateLesson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formEl = event.currentTarget
    const data = new FormData(formEl)
    const input: LessonInput = {
      slug: String(data.get('slug') ?? ''),
      title: String(data.get('title') ?? ''),
      description: String(data.get('description') ?? ''),
      rutube_video_id: String(data.get('rutube_video_id') ?? '').trim(),
      position: Number(data.get('position') ?? 0),
      is_published: data.get('is_published') === 'on',
    }
    setError('')
    try {
      const created = await createLesson(courseId, input)
      setLessons((list) => [...list, created].sort((a, b) => a.position - b.position))
      formEl.reset()
      setSaved(false)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось создать урок')
    }
  }

  async function handleSaveLesson(lesson: Lesson, input: LessonInput) {
    setError('')
    try {
      const updated = await updateLesson(lesson.id, input)
      setLessons((list) => list.map((l) => (l.id === updated.id ? updated : l)).sort((a, b) => a.position - b.position))
      setSaved(false)
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось сохранить урок')
    }
  }

  async function handleDeleteLesson(lesson: Lesson) {
    if (!window.confirm(`Удалить урок «${lesson.title}»?`)) return
    try {
      await deleteLesson(lesson.id)
      setLessons((list) => list.filter((l) => l.id !== lesson.id))
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось удалить урок')
    }
  }

  if (loading) return <p className="state">Загрузка…</p>

  return (
    <section className="admin-main">
      <p className="breadcrumbs">
        <Link to="/admin">← Курсы</Link>
      </p>
      <h1>{isNew ? 'Новый курс' : form.title || 'Редактор курса'}</h1>

      <form onSubmit={(e) => void handleSaveCourse(e)} className="admin-form admin-card">
        <label>
          Название
          <input value={form.title} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </label>
        <label>
          Slug (kebab-case)
          <input value={form.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(e) => setForm({ ...form, slug: e.target.value })} />
        </label>
        <label>
          Описание
          <textarea value={form.description} rows={3} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <label>
          Уровень
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as CourseLevel })}>
            {levels.map((level) => (
              <option key={level} value={level}>
                {levelLabels[level]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Раздел подготовки
          <select value={form.track_id} onChange={(e) => setForm({ ...form, track_id: e.target.value })}>
            <option value="">— без раздела —</option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-check">
          <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
          Опубликован
        </label>
        {error && <p className="state state-error">{error}</p>}
        <div className="admin-actions">
          <button type="submit" disabled={saving}>
            {saving ? 'Сохранение…' : isNew ? 'Создать курс' : 'Сохранить курс'}
          </button>
          {saved && <span className="admin-saved">Сохранено</span>}
        </div>
      </form>

      {!isNew && courseId && (
        <>
          <h2>Уроки</h2>
          {lessons.length === 0 ? (
            <p className="state">Уроков пока нет</p>
          ) : (
            <ul className="admin-lesson-list">
              {lessons.map((lesson) => (
                <li key={lesson.id}>
                  <LessonRow
                    lesson={lesson}
                    onSave={(input) => void handleSaveLesson(lesson, input)}
                    onDelete={() => void handleDeleteLesson(lesson)}
                  />
                </li>
              ))}
            </ul>
          )}

          <h3>Новый урок</h3>
          <form onSubmit={(e) => void handleCreateLesson(e)} className="admin-form admin-card">
            <label>
              Название
              <input name="title" required />
            </label>
            <label>
              Slug (kebab-case)
              <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
            </label>
            <label>
              Описание
              <textarea name="description" rows={2} />
            </label>
            <label>
              Rutube video id
              <input name="rutube_video_id" placeholder="например: 4cb02eb0686c4ad5a6ec4a7db2f8d2e1" />
            </label>
            <label>
              Позиция
              <input name="position" type="number" min={0} defaultValue={nextPosition(lessons)} required />
            </label>
            <label className="admin-check">
              <input name="is_published" type="checkbox" />
              Опубликован
            </label>
            <div className="admin-actions">
              <button type="submit">Создать урок</button>
            </div>
          </form>
        </>
      )}
    </section>
  )
}

interface LessonRowProps {
  lesson: Lesson
  onSave: (input: LessonInput) => void
  onDelete: () => void
}

function LessonRow({ lesson, onSave, onDelete }: LessonRowProps) {
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState<LessonInput>({
    slug: lesson.slug,
    title: lesson.title,
    description: lesson.description,
    rutube_video_id: lesson.rutube_video_id,
    position: lesson.position,
    is_published: lesson.is_published,
  })

  return (
    <div className="admin-lesson-row">
      <div className="admin-lesson-head">
        <span className="lesson-pos">{lesson.position}</span>
        <strong>{lesson.title}</strong>
        <span className={`badge ${lesson.is_published ? 'badge-live' : 'badge-draft'}`}>
          {lesson.is_published ? 'Опубликован' : 'Черновик'}
        </span>
        <span className="admin-lesson-actions">
          <button type="button" className="admin-link" onClick={() => setEditing(!editing)}>
            {editing ? 'Свернуть' : 'Изменить'}
          </button>
          <button type="button" className="admin-link admin-link-danger" onClick={onDelete}>
            Удалить
          </button>
        </span>
      </div>
      {editing && (
        <form
          className="admin-form admin-lesson-form"
          onSubmit={(e) => {
            e.preventDefault()
            onSave(form)
            setEditing(false)
          }}
        >
          <label>
            Название
            <input value={form.title} required onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
          <label>
            Slug
            <input value={form.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </label>
          <label>
            Описание
            <textarea value={form.description} rows={2} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label>
            Rutube video id
            <input value={form.rutube_video_id} onChange={(e) => setForm({ ...form, rutube_video_id: e.target.value })} />
          </label>
          <label>
            Позиция
            <input
              type="number"
              min={0}
              value={form.position}
              onChange={(e) => setForm({ ...form, position: Number(e.target.value) })}
            />
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
            Опубликован
          </label>
          <div className="admin-actions">
            <button type="submit">Сохранить урок</button>
          </div>
        </form>
      )}
    </div>
  )
}
