import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import { currentUser } from '../auth'
import { checkPuzzle, fetchPuzzle, submitAttempt } from '../puzzleApi'
import type { MoveCheck, PublicPuzzle } from '../puzzleApi'

export function PuzzlePage() {
  const { id } = useParams()
  const [puzzle, setPuzzle] = useState<PublicPuzzle | null>(null)
  const [game, setGame] = useState<Chess | null>(null)
  const [status, setStatus] = useState<MoveCheck | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [user] = useState(currentUser())
  const movesRef = useRef<string[]>([])
  const finishedRef = useRef(false)

  useEffect(() => {
    if (!id) return
    fetchPuzzle(id)
      .then((p) => {
        setPuzzle(p)
        setGame(new Chess(p.fen))
        movesRef.current = []
        finishedRef.current = false
        setStatus(null)
        setMessage('')
        setError('')
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'unknown error'))
      .finally(() => setLoading(false))
  }, [id])

  const onPieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: { piece: { pieceType: string }; sourceSquare: string; targetSquare: string | null }) => {
      if (!game || finishedRef.current || !targetSquare) return false
      const probe = new Chess(game.fen())
      let move
      try {
        move = probe.move({ from: sourceSquare, to: targetSquare, promotion: 'q' })
      } catch {
        return false
      }
      const uci = `${move.from}${move.to}${move.promotion ?? ''}`
      movesRef.current = [...movesRef.current, uci]
      try {
        game.move({ from: sourceSquare, to: targetSquare, promotion: 'q' })
      } catch {
        movesRef.current = movesRef.current.slice(0, -1)
        return false
      }
      checkPuzzle(id ?? '', movesRef.current)
        .then((result) => {
          setStatus(result)
          if (result.status === 'solved') {
            finishedRef.current = true
            setMessage('Верно! Задача решена.')
            if (user) void submitAttempt(id ?? '', movesRef.current)
          } else if (result.status === 'failed') {
            finishedRef.current = true
            setMessage(result.expected ? `Неверно. Ожидался ход ${result.expected}.` : 'Неверно.')
          } else if (result.status === 'in_progress' && result.opponent) {
            const opponentUci = result.opponent
            window.setTimeout(() => {
              const reply = {
                from: opponentUci.slice(0, 2),
                to: opponentUci.slice(2, 4),
                promotion: opponentUci.slice(4) || 'q',
              }
              try {
                game.move(reply)
              } catch {
                // opponent reply is always legal; ignore
              }
            }, 400)
          }
        })
        .catch((err: unknown) => {
          movesRef.current = movesRef.current.slice(0, -1)
          setMessage(err instanceof Error ? err.message : 'Ошибка проверки')
        })
      return true
    },
    [game, id, user],
  )

  const finished = status?.status === 'solved' || status?.status === 'failed'

  function restart() {
    if (!puzzle) return
    setGame(new Chess(puzzle.fen))
    movesRef.current = []
    finishedRef.current = false
    setStatus(null)
    setMessage('')
  }

  if (loading) return <p className="state">Загрузка…</p>

  if (error || !puzzle) {
    return (
      <section className="profile">
        <p className="state state-error">{error || 'Задача не найдена'}</p>
        <p className="breadcrumbs">
          <Link to="/puzzles">← К задачнику</Link>
        </p>
      </section>
    )
  }

  return (
    <section className="profile puzzle-page">
      <p className="breadcrumbs">
        <Link to="/puzzles">← К задачнику</Link>
      </p>
      <h1>{puzzle.title}</h1>
      <p className="auth-sub">
        <span className="badge">{puzzle.theme}</span>{' '}
        <span className="level">Сложность {puzzle.difficulty}</span> · Ходов в решении: {puzzle.move_count}
      </p>
      <div className="puzzle-board-wrap">
        <Chessboard
          options={{
            position: game?.fen() ?? puzzle.fen,
            boardOrientation: puzzle.fen.split(' ')[1] === 'b' ? 'black' : 'white',
            allowDragging: !finished,
            onPieceDrop,
          }}
        />
      </div>
      {message && <p className={`puzzle-message status-${status?.status ?? ''}`}>{message}</p>}
      {finished && (
        <div className="admin-actions puzzle-restart">
          <button type="button" className="admin-button" onClick={restart}>
            Решить заново
          </button>
        </div>
      )}
    </section>
  )
}
