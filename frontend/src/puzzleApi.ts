import { authFetch, UnauthorizedError } from './auth'

export interface PublicPuzzle {
  id: string
  title: string
  fen: string
  move_count: number
  theme: string
  difficulty: number
  set_id?: string
  created_at: string
}

export interface Puzzle {
  id: string
  title: string
  fen: string
  solution: string[]
  opponent_moves?: string[]
  theme: string
  difficulty: number
  set_id?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface MoveCheck {
  status: 'solved' | 'failed' | 'in_progress'
  correct: boolean
  expected?: string
  opponent?: string
}

export interface PuzzleSet {
  id: string
  title: string
  description: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface PuzzleSetWithStats extends PuzzleSet {
  puzzle_count: number
}

export interface MyPuzzleSet extends PuzzleSetWithStats {
  solved_by_user: number
}

export interface PuzzleAttempt {
  id: string
  puzzle_id: string
  user_id: string
  moves: string[]
  status: 'solved' | 'failed'
  created_at: string
}

export interface PuzzleStats {
  attempts_total: number
  solved_total: number
  failed_total: number
  solved_puzzles: number
}

async function jsonOrThrow(response: Response): Promise<unknown> {
  if (response.status === 401) {
    throw new UnauthorizedError()
  }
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

export async function fetchPuzzles(
  filters: { theme?: string; difficulty?: number; set_id?: string } = {},
): Promise<PublicPuzzle[]> {
  const params = new URLSearchParams()
  if (filters.theme) params.set('theme', filters.theme)
  if (filters.difficulty) params.set('difficulty', String(filters.difficulty))
  if (filters.set_id) params.set('set_id', filters.set_id)
  const query = params.toString()
  const response = await fetch(`/api/v1/puzzles${query ? `?${query}` : ''}`)
  const body = (await jsonOrThrow(response)) as { puzzles: PublicPuzzle[] }
  return body.puzzles
}

export async function fetchPuzzle(id: string): Promise<PublicPuzzle> {
  const response = await fetch(`/api/v1/puzzles/${id}`)
  const body = (await jsonOrThrow(response)) as { puzzle: PublicPuzzle }
  return body.puzzle
}

export async function checkPuzzle(id: string, moves: string[]): Promise<MoveCheck> {
  const response = await fetch(`/api/v1/puzzles/${id}/check`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ moves }),
  })
  const body = (await jsonOrThrow(response)) as { result: MoveCheck }
  return body.result
}

export async function submitAttempt(id: string, moves: string[]): Promise<{ result: MoveCheck; attempt?: PuzzleAttempt }> {
  const response = await authFetch(`/api/v1/puzzles/${id}/attempt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ moves }),
  })
  const body = (await jsonOrThrow(response)) as { result: MoveCheck; attempt?: PuzzleAttempt }
  return { result: body.result, attempt: body.attempt }
}

export async function fetchPuzzleStats(): Promise<PuzzleStats> {
  const response = await authFetch('/api/v1/puzzles/me/stats')
  const body = (await jsonOrThrow(response)) as { stats: PuzzleStats }
  return body.stats
}

export async function createPuzzle(puzzle: Omit<Puzzle, 'id' | 'created_at' | 'updated_at' | 'created_by'>): Promise<Puzzle> {
  const response = await authFetch('/api/v1/admin/puzzles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(puzzle),
  })
  const body = (await jsonOrThrow(response)) as { puzzle: Puzzle }
  return body.puzzle
}

export async function updatePuzzle(id: string, puzzle: Omit<Puzzle, 'id' | 'created_at' | 'updated_at' | 'created_by'>): Promise<Puzzle> {
  const response = await authFetch(`/api/v1/admin/puzzles/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(puzzle),
  })
  const body = (await jsonOrThrow(response)) as { puzzle: Puzzle }
  return body.puzzle
}

export async function deletePuzzle(id: string): Promise<void> {
  const response = await authFetch(`/api/v1/admin/puzzles/${id}`, { method: 'DELETE' })
  await jsonOrThrow(response)
}

export async function fetchPuzzleSets(): Promise<PuzzleSetWithStats[]> {
  const response = await fetch('/api/v1/puzzle-sets')
  const body = (await jsonOrThrow(response)) as { sets: PuzzleSetWithStats[] }
  return body.sets
}

export async function fetchMySetProgress(): Promise<MyPuzzleSet[]> {
  const response = await authFetch('/api/v1/puzzles/me/sets')
  const body = (await jsonOrThrow(response)) as { sets: MyPuzzleSet[] }
  return body.sets
}

export async function createSet(title: string, description: string): Promise<PuzzleSet> {
  const response = await authFetch('/api/v1/admin/puzzle-sets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description }),
  })
  const body = (await jsonOrThrow(response)) as { set: PuzzleSet }
  return body.set
}

export async function updateSet(id: string, title: string, description: string): Promise<PuzzleSet> {
  const response = await authFetch(`/api/v1/admin/puzzle-sets/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description }),
  })
  const body = (await jsonOrThrow(response)) as { set: PuzzleSet }
  return body.set
}

export async function deleteSet(id: string): Promise<void> {
  const response = await authFetch(`/api/v1/admin/puzzle-sets/${id}`, { method: 'DELETE' })
  await jsonOrThrow(response)
}

export async function assignPuzzleToSet(puzzleId: string, setId: string): Promise<void> {
  const response = await authFetch(`/api/v1/admin/puzzles/${puzzleId}/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ set_id: setId }),
  })
  await jsonOrThrow(response)
}

export async function importLichessPuzzle(url: string, title: string, setId: string): Promise<Puzzle> {
  const response = await authFetch('/api/v1/admin/puzzles/import-lichess', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, title, set_id: setId }),
  })
  const body = (await jsonOrThrow(response)) as { puzzle: Puzzle }
  return body.puzzle
}
