export interface TrackCourse {
  id: string
  slug: string
  title: string
  description: string
  level: string
  lesson_count: number
}

export interface Track {
  id: string
  slug: string
  title: string
  description: string
  level: string
  position: number
  is_published: boolean
}

export interface TrackWithCourses extends Track {
  courses?: TrackCourse[]
}

async function jsonOrThrow(response: Response): Promise<unknown> {
  if (!response.ok) {
    let detail = ''
    try {
      const body = (await response.json()) as { error?: string }
      detail = body.error ?? ''
    } catch {
      // no JSON body
    }
    throw new Error(detail || `HTTP ${response.status}`)
  }
  return response.json()
}

export async function fetchTracks(): Promise<Track[]> {
  const response = await fetch('/api/v1/tracks')
  const body = (await jsonOrThrow(response)) as { tracks: Track[] }
  return body.tracks
}

export async function fetchTrack(slug: string): Promise<{ track: Track; courses: TrackCourse[] }> {
  const response = await fetch(`/api/v1/tracks/${slug}`)
  const body = (await jsonOrThrow(response)) as { track: Track; courses: TrackCourse[] }
  return { track: body.track, courses: body.courses }
}
