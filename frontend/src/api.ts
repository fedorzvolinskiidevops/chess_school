export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'

export interface Course {
  id: string
  slug: string
  title: string
  description: string
  level: CourseLevel
  track_id?: string
  is_published: boolean
  created_at: string
  updated_at: string
}

export interface Lesson {
  id: string
  course_id: string
  slug: string
  title: string
  description: string
  rutube_video_id: string
  position: number
  is_published: boolean
  created_at: string
  updated_at: string
}

interface CoursesResponse {
  courses: Course[]
}

interface CourseResponse {
  course: Course
  lessons: Lesson[]
}

interface LessonResponse {
  course: Course
  lesson: Lesson
}

export async function getCourses(): Promise<Course[]> {
  const response = await fetch('/api/v1/courses')
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const body = (await response.json()) as CoursesResponse
  return body.courses
}

export async function getCourse(slug: string): Promise<CourseResponse> {
  const response = await fetch(`/api/v1/courses/${encodeURIComponent(slug)}`)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return (await response.json()) as CourseResponse
}

export async function getLesson(
  courseSlug: string,
  lessonSlug: string,
): Promise<LessonResponse> {
  const response = await fetch(
    `/api/v1/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}`,
  )
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return (await response.json()) as LessonResponse
}
