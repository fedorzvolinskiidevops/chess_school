import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchPuzzles } from '../puzzleApi'
import type { PublicPuzzle } from '../puzzleApi'

const THEMES = ['мат в 1', 'мат в 2', 'тактика', 'дебют', 'эндшпиль', 'lichess']

export function PuzzlesPage() {
  const [puzzles, setPuzzles] = useState<PublicPuzzle[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [theme, setTheme] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [searchParams] = useSearchParams()
  const setId = searchParams.get('set_id') ?? ''

  const load = useCallback(() => {
    const difficultyNum = Number(difficulty)
    fetchPuzzles({
      theme: theme || undefined,
      difficulty: difficulty ? difficultyNum : undefined,
      set_id: setId || undefined,
    })
      .then((list) => {
        setPuzzles(list)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'unknown error'))
      .finally(() => setLoading(false))
  }, [theme, difficulty, setId])

  useEffect(() => {
    load()
  }, [load])

  return (
    <section className="profile">
      <p className="breadcrumbs">
        <Link to="/sets">← Серии задач</Link>
      </p>
      <h1>Задачник</h1>
      <p className="auth-sub">Решайте шахматные задачи и отслеживайте свой прогресс.</p>
      <div className="puzzle-filters">
        <select value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Тема">
          <option value="">Все темы</option>
          {THEMES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Сложность">
          <option value="">Любая сложность</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="state state-error">{error}</p>}
      {loading ? (
        <p className="state">Загрузка…</p>
      ) : puzzles.length === 0 ? (
        <p className="state">Задач пока нет</p>
      ) : (
        <ul className="course-list">
          {puzzles.map((p) => (
            <li key={p.id}>
              <Link to={`/puzzles/${p.id}`} className="course-card puzzle-card">
                <span className="level">#{p.difficulty}</span>
                <span className="badge">{p.theme}</span>
                <h2>{p.title}</h2>
                <p>Ходов в решении: {p.move_count}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
