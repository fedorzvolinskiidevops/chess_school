import { authFetch, currentUser, UnauthorizedError } from './auth'
import type { AuthUser } from './auth'

export type ProgressStatus = 'in_progress' | 'completed'

export interface ProgressRecord {
  lesson_id: string
  status: ProgressStatus
  player_position: number
  updated_at: string
}

export interface ProgressRef {
  lesson_id: string
  lesson_slug: string
  lesson_title: string
  course_id: string
  course_slug: string
  course_title: string
  status: ProgressStatus
  player_position: number
  updated_at: string
}

export async function putProgress(
  lessonId: string,
  status: ProgressStatus,
  playerPosition: number,
): Promise<ProgressRecord> {
  const response = await authFetch(`/api/v1/lessons/${lessonId}/progress`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lesson_id: lessonId, status, player_position: playerPosition }),
  })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const body = (await response.json()) as { progress: ProgressRecord }
  return body.progress
}

export async function getProgress(lessonId: string): Promise<ProgressRecord | null> {
  const response = await authFetch(`/api/v1/lessons/${lessonId}/progress`)
  if (response.status === 404) {
    return null
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const body = (await response.json()) as { progress: ProgressRecord }
  return body.progress
}

export async function getMyProgress(): Promise<ProgressRef[]> {
  const response = await authFetch('/api/v1/progress')
  if (response.status === 401) {
    throw new UnauthorizedError()
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const body = (await response.json()) as { progress: ProgressRef[] }
  return body.progress
}

export function storedUser(): AuthUser | null {
  return currentUser()
}
