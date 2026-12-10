export type CourseLevel = 'beginner' | 'intermediate' | 'advanced'

export interface Course {
  id: string
  slug: string
  title: string
  description: string
  level: CourseLevel
  is_published: boolean
  created_at: string
  updated_at: string
}

interface CoursesResponse {
  courses: Course[]
}

export async function getCourses(): Promise<Course[]> {
  const response = await fetch('/api/v1/courses')
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const body = (await response.json()) as CoursesResponse
  return body.courses
}
