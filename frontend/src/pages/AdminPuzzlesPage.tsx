import { useCallback, useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { currentUser } from '../auth'
import {
  assignPuzzleToSet,
  createPuzzle,
  createSet,
  deletePuzzle,
  deleteSet,
  fetchPuzzleSets,
  fetchPuzzles,
  importLichessPuzzle,
  updatePuzzle,
} from '../puzzleApi'
import type { PublicPuzzle, PuzzleSetWithStats } from '../puzzleApi'

const THEMES = ['мат в 1', 'мат в 2', 'тактика', 'дебют', 'эндшпиль', 'lichess']

interface PuzzleForm {
  title: string
  fen: string
  solution: string
  opponent: string
  theme: string
  difficulty: string
  set_id: string
}

const emptyForm: PuzzleForm = {
  title: '',
  fen: '',
  solution: '',
  opponent: '',
  theme: THEMES[0],
  difficulty: '5',
  set_id: '',
}

export function AdminPuzzlesPage() {
  const [user] = useState(currentUser())
  const [puzzles, setPuzzles] = useState<PublicPuzzle[]>([])
  const [sets, setSets] = useState<PuzzleSetWithStats[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<PuzzleForm>(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [saved, setSaved] = useState('')
  const [importUrl, setImportUrl] = useState('')
  const [importTitle, setImportTitle] = useState('')
  const [importSetId, setImportSetId] = useState('')
  const [importing, setImporting] = useState(false)
  const [newSetTitle, setNewSetTitle] = useState('')
  const [newSetDesc, setNewSetDesc] = useState('')

  const reload = useCallback(() => {
    Promise.all([fetchPuzzles(), fetchPuzzleSets()])
      .then(([list, setList]) => {
        setPuzzles(list)
        setSets(setList)
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'unknown error'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  if (!user || !(user.role === 'teacher' || user.role === 'admin')) {
    return <Navigate to="/admin/login" replace />
  }

  function startEdit(p: PublicPuzzle) {
    setEditingId(p.id)
    setForm({
      title: p.title,
      fen: p.fen,
      solution: '',
      opponent: '',
      theme: p.theme,
      difficulty: String(p.difficulty),
      set_id: p.set_id ?? '',
    })
    setSaved('')
  }

  function resetForm() {
    setEditingId('')
    setForm(emptyForm)
    setSaved('')
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSaved('')
    const solution = form.solution
      .split(/[\s,]+/)
      .map((m) => m.trim())
      .filter((m) => m.length > 0)
    const payload = {
      title: form.title,
      fen: form.fen,
      solution,
      opponent_moves: form.opponent
        .split(/[\s,]+/)
        .map((m) => m.trim())
        .filter((m) => m.length > 0),
      theme: form.theme,
      difficulty: Number(form.difficulty),
      set_id: form.set_id || undefined,
    }
    try {
      if (editingId) {
        await updatePuzzle(editingId, payload)
        setSaved('Сохранено')
      } else {
        await createPuzzle(payload)
        setSaved('Задача создана')
        resetForm()
      }
      reload()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить задачу')
    }
  }

  async function handleDelete(p: PublicPuzzle) {
    if (!window.confirm(`Удалить задачу «${p.title}»?`)) return
    try {
      await deletePuzzle(p.id)
      if (editingId === p.id) resetForm()
      reload()
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось удалить задачу')
    }
  }

  async function handleAssign(p: PublicPuzzle, setId: string) {
    try {
      await assignPuzzleToSet(p.id, setId)
      reload()
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось назначить серию')
    }
  }

  async function handleCreateSet(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    try {
      await createSet(newSetTitle, newSetDesc)
      setNewSetTitle('')
      setNewSetDesc('')
      setSaved('Серия создана')
      reload()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Не удалось создать серию')
    }
  }

  async function handleDeleteSet(x: PuzzleSetWithStats) {
    if (!window.confirm(`Удалить серию «${x.title}»? Задачи останутся без серии.`)) return
    try {
      await deleteSet(x.id)
      reload()
    } catch (err: unknown) {
      window.alert(err instanceof Error ? err.message : 'Не удалось удалить серию')
    }
  }

  async function handleImport(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setSaved('')
    setImporting(true)
    try {
      await importLichessPuzzle(importUrl, importTitle, importSetId)
      setImportUrl('')
      setImportTitle('')
      setSaved('Задача импортирована из Lichess')
      reload()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Импорт не удался')
    } finally {
      setImporting(false)
    }
  }

  return (
    <section className="admin-main">
      <p className="breadcrumbs">
        <Link to="/admin">← Админка</Link>
      </p>
      <h1>Задачник</h1>
      {error && <p className="state state-error">{error}</p>}
      {loading ? (
        <p className="state">Загрузка…</p>
      ) : puzzles.length === 0 ? (
        <p className="state">Задач пока нет</p>
      ) : (
        <ul className="admin-lesson-list">
          {puzzles.map((p) => (
            <li key={p.id}>
              <div className="admin-lesson-row slot-row">
                <span>
                  <strong>{p.title}</strong> · {p.theme} · сложность {p.difficulty} · ходов {p.move_count}
                </span>
                <span className="admin-lesson-actions">
                  <select
                    value={p.set_id ?? ''}
                    onChange={(e) => void handleAssign(p, e.target.value)}
                    aria-label="Серия"
                  >
                    <option value="">— без серии —</option>
                    {sets.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="admin-link" onClick={() => startEdit(p)}>
                    Изменить
                  </button>
                  <button
                    type="button"
                    className="admin-link admin-link-danger"
                    onClick={() => void handleDelete(p)}
                  >
                    Удалить
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2>Серии</h2>
      {sets.length > 0 && (
        <ul className="admin-lesson-list">
          {sets.map((x) => (
            <li key={x.id}>
              <div className="admin-lesson-row slot-row">
                <span>
                  <strong>{x.title}</strong> · {x.puzzle_count} задач
                  {x.description && <span className="set-desc"> — {x.description}</span>}
                </span>
                <button
                  type="button"
                  className="admin-link admin-link-danger"
                  onClick={() => void handleDeleteSet(x)}
                >
                  Удалить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => void handleCreateSet(e)} className="admin-form admin-card">
        <label>
          Новая серия: название
          <input value={newSetTitle} onChange={(e) => setNewSetTitle(e.target.value)} required />
        </label>
        <label>
          Описание
          <input value={newSetDesc} onChange={(e) => setNewSetDesc(e.target.value)} />
        </label>
        <div className="admin-actions">
          <button type="submit">Создать серию</button>
        </div>
      </form>

      <h2>Импорт из Lichess</h2>
      <form onSubmit={(e) => void handleImport(e)} className="admin-form admin-card">
        <label>
          Ссылка на задачу (https://lichess.org/training/...)
          <input
            value={importUrl}
            onChange={(e) => setImportUrl(e.target.value)}
            placeholder="https://lichess.org/training/AbCdE"
            required
          />
        </label>
        <label>
          Название (необязательно)
          <input value={importTitle} onChange={(e) => setImportTitle(e.target.value)} />
        </label>
        <label>
          Серия
          <select value={importSetId} onChange={(e) => setImportSetId(e.target.value)}>
            <option value="">— без серии —</option>
            {sets.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
          </select>
        </label>
        <div className="admin-actions">
          <button type="submit" disabled={importing}>
            {importing ? 'Импорт…' : 'Импортировать'}
          </button>
        </div>
      </form>

      <h2>{editingId ? 'Изменить задачу' : 'Новая задача'}</h2>
      <form onSubmit={(e) => void handleSubmit(e)} className="admin-form admin-card">
        <label>
          Название
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </label>
        <label>
          FEN
          <input
            value={form.fen}
            onChange={(e) => setForm({ ...form, fen: e.target.value })}
            placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
            required
          />
        </label>
        <label>
          Решение (ходы игрока в UCI, через пробел: e2e4 e7e5)
          <input
            value={form.solution}
            onChange={(e) => setForm({ ...form, solution: e.target.value })}
            placeholder="e2e4 e7e5"
            required={editingId === ''}
          />
        </label>
        <label>
          Ходы соперника (UCI через пробел, между ходами игрока)
          <input
            value={form.opponent}
            onChange={(e) => setForm({ ...form, opponent: e.target.value })}
            placeholder="e7e5 g8f6"
          />
        </label>
        <label>
          Серия
          <select value={form.set_id} onChange={(e) => setForm({ ...form, set_id: e.target.value })}>
            <option value="">— без серии —</option>
            {sets.map((x) => (
              <option key={x.id} value={x.id}>
                {x.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Тема
          <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>
            {THEMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Сложность (1–10)
          <input
            type="number"
            min={1}
            max={10}
            value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            required
          />
        </label>
        <div className="admin-actions">
          <button type="submit">{editingId ? 'Сохранить' : 'Создать'}</button>
          {editingId && (
            <button type="button" className="admin-button" onClick={resetForm}>
              Отменить
            </button>
          )}
          {saved && <span className="admin-saved">{saved}</span>}
        </div>
      </form>
    </section>
  )
}
