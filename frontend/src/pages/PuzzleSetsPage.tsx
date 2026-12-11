import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { currentUser } from '../auth'
import { fetchMySetProgress, fetchPuzzleSets } from '../puzzleApi'
import type { MyPuzzleSet, PuzzleSetWithStats } from '../puzzleApi'

export function PuzzleSetsPage() {
  const [user] = useState(currentUser())
  const [sets, setSets] = useState<MyPuzzleSet[] | PuzzleSetWithStats[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(() => {
    const request = user ? fetchMySetProgress() : fetchPuzzleSets()
    request
      .then((list) => {
        setSets(list)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'unknown error'))
      .finally(() => setLoading(false))
  }, [user])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section className="profile">
      <h1>Серии задач</h1>
      <p className="auth-sub">Тематические подборки: решайте задачи одну за другой и следите за прогрессом.</p>
      {error && <p className="state state-error">{error}</p>}
      {loading ? (
        <p className="state">Загрузка…</p>
      ) : sets.length === 0 ? (
        <p className="state">Серий пока нет</p>
      ) : (
        <ul className="course-list">
          {sets.map((x) => {
            const solved = 'solved_by_user' in x ? x.solved_by_user : null
            const total = x.puzzle_count
            const pct = solved !== null && total > 0 ? Math.round((solved / total) * 100) : null
            return (
              <li key={x.id}>
                <Link to={`/puzzles?set_id=${x.id}`} className="course-card">
                  <span className="level">{total} задач</span>
                  {x.description && <p className="set-desc">{x.description}</p>}
                  <h2>{x.title}</h2>
                  {solved !== null && total > 0 && (
                    <p>
                      Решено {solved} из {total}
                      {pct !== null && <span className="set-progress-bar"><span style={{ width: `${pct}%` }} /></span>}
                    </p>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
