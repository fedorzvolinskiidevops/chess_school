import { authFetch } from './auth'
import type { Course, CourseLevel, Lesson } from './api'

export interface CourseInput {
  slug: string
  title: string
  description: string
  level: CourseLevel
  track_id?: string
  is_published: boolean
}

export interface LessonInput {
  slug: string
  title: string
  description: string
  rutube_video_id: string
  position: number
  is_published: boolean
}

function jsonHeaders(): Record<string, string> {
  return { 'Content-Type': 'application/json' }
}

export async function fetchAdminCourses(): Promise<Course[]> {
  const response = await authFetch('/api/v1/courses')
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const body = (await response.json()) as { courses: Course[] }
  return body.courses
}

export async function fetchAdminCourse(slug: string): Promise<{ course: Course; lessons: Lesson[] }> {
  const response = await authFetch(`/api/v1/courses/${encodeURIComponent(slug)}`)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return (await response.json()) as { course: Course; lessons: Lesson[] }
}

export async function createCourse(input: CourseInput): Promise<Course> {
  const response = await authFetch('/api/v1/admin/courses', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw await httpError(response)
  }
  return (await response.json()) as Course
}

export async function updateCourse(id: string, input: CourseInput): Promise<Course> {
  const response = await authFetch(`/api/v1/admin/courses/${id}`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw await httpError(response)
  }
  return (await response.json()) as Course
}

export async function deleteCourse(id: string): Promise<void> {
  const response = await authFetch(`/api/v1/admin/courses/${id}`, { method: 'DELETE' })
  if (!response.ok) {
    throw await httpError(response)
  }
}

export async function createLesson(courseId: string, input: LessonInput): Promise<Lesson> {
  const response = await authFetch(`/api/v1/admin/courses/${courseId}/lessons`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw await httpError(response)
  }
  return (await response.json()) as Lesson
}

export async function updateLesson(lessonId: string, input: LessonInput): Promise<Lesson> {
  const response = await authFetch(`/api/v1/admin/lessons/${lessonId}`, {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    throw await httpError(response)
  }
  return (await response.json()) as Lesson
}

export async function deleteLesson(lessonId: string): Promise<void> {
  const response = await authFetch(`/api/v1/admin/lessons/${lessonId}`, { method: 'DELETE' })
  if (!response.ok) {
    throw await httpError(response)
  }
}

async function httpError(response: Response): Promise<Error> {
  let detail = ''
  try {
    const body = (await response.json()) as { error?: string }
    detail = body.error ?? ''
  } catch {
    // no JSON body
  }
  if (response.status === 409) {
    return new Error(detail || 'Такой slug уже существует')
  }
  if (response.status === 400) {
    return new Error(detail || 'Проверьте заполнение полей')
  }
  return new Error(detail || `HTTP ${response.status}`)
}
